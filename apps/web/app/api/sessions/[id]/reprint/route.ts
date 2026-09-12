import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { reprintSchema } from '@photobooth/validation';
import { generateNanoid } from '@photobooth/shared';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const validated = reprintSchema.parse({ ...body, session_id: params.id });

    const supabase = createServerClient();
    const idempotencyKey = `reprint_${params.id}_${generateNanoid('', 8)}`;

    // 1. Create print job
    const { data: job, error: jobError } = await supabase.from('print_jobs').insert({
      tenant_id: '11111111-1111-1111-1111-111111111111',
      session_id: params.id,
      station_id: validated.station_id,
      printer_id: validated.printer_id,
      idempotency_key: idempotencyKey,
      status: 'QUEUED',
      copies: validated.copies,
      image_url: 'https://storage.supabase.co/photobooth-final/sample_strip.jpg'
    }).select().single();

    if (jobError) throw jobError;

    // 2. Log audit trail (Blueprint section 22: "Semua reprint masuk audit log.")
    await supabase.from('audit_logs').insert({
      tenant_id: '11111111-1111-1111-1111-111111111111',
      action: 'REPRINT',
      entity_type: 'PRINT_JOB',
      entity_id: job.id,
      payload: {
        session_id: params.id,
        copies: validated.copies,
        printer_id: validated.printer_id,
        reason: validated.reason,
        idempotency_key: idempotencyKey
      }
    });

    return NextResponse.json({ success: true, print_job: job });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
