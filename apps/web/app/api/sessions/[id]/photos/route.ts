import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from '@photobooth/validation';
import { ApiError, apiError, checkDb, requireOperations, requirePermission, requireResourceAssignment, uuid } from '@/lib/backend/operations';

export const runtime = 'nodejs';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 64 * 1024;
const uploadSchema = z.object({
  file: z.instanceof(Blob).refine(file => file.size > 0 && file.size <= MAX_FILE_BYTES, 'Image must be between 1 byte and 10 MB')
    .refine(file => file.type === 'image/jpeg', 'A JPEG camera capture is required'),
  asset_type: z.enum(['ORIGINAL', 'FINAL']),
  slot_index: z.coerce.number().int().min(0).max(9),
  width: z.coerce.number().int().min(1).max(4096),
  height: z.coerce.number().int().min(1).max(4096),
}).strict();

// Inspect JPEG frame headers rather than trusting client MIME/dimension metadata.
function jpegDimensions(bytes: Buffer) {
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) {
    throw new ApiError('Invalid or incomplete JPEG', 400);
  }
  let offset = 2;
  let dimensions: { width: number; height: number } | null = null;
  while (offset < bytes.length - 2) {
    if (bytes[offset++] !== 0xff) throw new ApiError('Invalid JPEG marker', 400);
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (offset + 2 > bytes.length) break;
    const size = bytes.readUInt16BE(offset);
    if (size < 2 || offset + size > bytes.length) throw new ApiError('Invalid JPEG segment', 400);
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (size < 8) throw new ApiError('Invalid JPEG frame', 400);
      dimensions = { height: bytes.readUInt16BE(offset + 3), width: bytes.readUInt16BE(offset + 5) };
    }
    if (marker === 0xda && dimensions) return dimensions;
    offset += size;
  }
  throw new ApiError('JPEG frame and scan are required', 400);
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const context = await requirePermission('photos.write');
    const { supabase, tenantId } = context;
    const sessionId = uuid.parse(params.id);
    const { data: session, error: sessionError } = await supabase.from('sessions').select('id, status, total_photos')
      .eq('tenant_id', tenantId).eq('id', sessionId).maybeSingle();
    checkDb(sessionError);
    if (!session) throw new ApiError('Session not found', 404);
    const fullSession = await supabase.from('sessions').select('event_id,station_id').eq('tenant_id', tenantId).eq('id', sessionId).single();
    checkDb(fullSession.error);
    if (!fullSession.data) throw new ApiError('Session not found', 404);
    await requireResourceAssignment(context, fullSession.data.event_id, fullSession.data.station_id);
    const contentType = req.headers.get('content-type');
    if (!contentType?.startsWith('multipart/form-data;') || !req.body) throw new ApiError('Multipart image upload required', 400);
    if (Number(req.headers.get('content-length')) > MAX_REQUEST_BYTES) throw new ApiError('Upload exceeds 10 MB limit', 413);

    // Bound the body even for chunked requests before parsing multipart data.
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > MAX_REQUEST_BYTES) { await reader.cancel(); throw new ApiError('Upload exceeds 10 MB limit', 413); }
      chunks.push(chunk.value);
    }
    let form: FormData;
    try {
      form = await new Request(req.url, { method: 'POST', headers: { 'content-type': contentType }, body: Buffer.concat(chunks) }).formData();
    } catch { throw new ApiError('Invalid multipart upload', 400); }
    const entries = Array.from(form.entries());
    if (new Set(entries.map(([key]) => key)).size !== entries.length) throw new ApiError('Duplicate upload fields are not allowed', 400);
    const body = uploadSchema.parse(Object.fromEntries(entries));
    if (body.slot_index >= session.total_photos || body.asset_type === 'FINAL' && body.slot_index !== 0) throw new ApiError('Invalid photo slot', 400);
    if (session.status !== (body.asset_type === 'ORIGINAL' ? 'SHOOTING' : 'PREVIEW')) throw new ApiError('Session is not accepting this photo type', 409);
    const bytes = Buffer.from(await body.file.arrayBuffer());
    const dimensions = jpegDimensions(bytes);
    if (dimensions.width !== body.width || dimensions.height !== body.height) throw new ApiError('Image dimensions do not match uploaded JPEG', 400);
    const bucket = body.asset_type === 'FINAL'
      ? process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || 'photobooth-final'
      : process.env.NEXT_PUBLIC_STORAGE_ORIGINAL_BUCKET || 'photobooth-originals';
    const storagePath = `${tenantId}/${sessionId}/${randomUUID()}.jpg`;
    const uploaded = await supabase.storage.from(bucket).upload(storagePath, bytes, { contentType: 'image/jpeg', upsert: false });
    checkDb(uploaded.error);

    try {
      const registered = await supabase.rpc('operational_mutation', {
        p_operation: 'create', p_entity: 'photos', p_id: sessionId,
        p_payload: {
          asset_type: body.asset_type, slot_index: body.slot_index, storage_path: storagePath,
          file_name: `${body.asset_type.toLowerCase()}-${body.slot_index}.jpg`, file_size_bytes: bytes.length,
          mime_type: 'image/jpeg', width: body.width, height: body.height,
        },
      });
      checkDb(registered.error);
      const photo = z.object({ id: uuid, storage_path: z.string() }).passthrough().parse(registered.data);
      let signedUrl: string | undefined;
      if (photo.storage_path !== storagePath) {
        const cleanup = await supabase.storage.from(bucket).remove([storagePath]);
        if (cleanup.error) console.error('Unable to remove duplicate photo upload', cleanup.error.message);
        const signed = await supabase.storage.from(bucket).createSignedUrl(photo.storage_path, 3600);
        checkDb(signed.error);
        if (!signed.data?.signedUrl) throw new ApiError('Previously saved photo is unavailable', 409);
        signedUrl = signed.data.signedUrl;
      }
      return NextResponse.json({ photo: { ...photo, ...(signedUrl ? { signed_url: signedUrl } : {}) } }, { status: 201 });
    } catch (error) {
      // On uncertain network/database failure keep the object: registration may have committed.
      if (error instanceof ApiError && error.status < 500) {
        const cleanup = await supabase.storage.from(bucket).remove([storagePath]);
        if (cleanup.error) console.error('Unable to remove rejected photo upload', cleanup.error.message);
      }
      throw error;
    }
  } catch (error) { return apiError(error); }
}
