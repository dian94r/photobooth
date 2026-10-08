import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@photobooth/database";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: { token: string; photoId: string } },
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { error: "Gallery download is not configured." },
      { status: 500 },
    );
  }

  const visitorClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
  });

  try {
    const { data: token, error: tokenError } = await visitorClient
      .from("public_tokens")
      .select("id, tenant_id, session_id, expires_at, is_revoked")
      .eq("token", params.token)
      .maybeSingle();

    if (
      tokenError ||
      !token ||
      token.is_revoked ||
      new Date(token.expires_at) <= new Date()
    ) {
      return NextResponse.json(
        { error: "Gallery not found or token is expired." },
        { status: 404 },
      );
    }

    const { data: photo, error: photoError } = await visitorClient
      .from("photos")
      .select("id, session_id, storage_path, file_name, mime_type")
      .eq("id", params.photoId)
      .eq("session_id", token.session_id)
      .eq("asset_type", "FINAL")
      .eq("is_confirmed", true)
      .maybeSingle();

    if (photoError || !photo) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    const { data: signedFile, error: signedUrlError } =
      await visitorClient.storage
        .from(
          process.env.NEXT_PUBLIC_STORAGE_FINAL_BUCKET || "photobooth-final",
        )
        .createSignedUrl(photo.storage_path, 300);

    if (signedUrlError || !signedFile?.signedUrl) {
      console.error(
        "[GET /api/gallery/download] Signed URL failed:",
        signedUrlError?.message,
      );
      return NextResponse.json(
        { error: "Unable to prepare the photo download." },
        { status: 500 },
      );
    }

    const fileResponse = await fetch(signedFile.signedUrl, {
      cache: "no-store",
    });
    if (!fileResponse.ok || !fileResponse.body) {
      return NextResponse.json(
        { error: "Unable to retrieve the photo file." },
        { status: 502 },
      );
    }

    const adminClient = createAdminClient();
    const { error: auditError } = await adminClient.from("audit_logs").insert({
      tenant_id: token.tenant_id,
      action: "GALLERY_DOWNLOAD",
      entity_type: "PHOTO",
      entity_id: photo.id,
      payload: {
        session_id: token.session_id,
        token_id: token.id,
        file_name: photo.file_name,
      },
    });

    if (auditError) {
      console.error(
        "[GET /api/gallery/download] Audit insert failed:",
        auditError.message,
      );
      return NextResponse.json(
        { error: "Unable to record the photo download." },
        { status: 500 },
      );
    }

    const safeFileName = photo.file_name.replace(/[\r\n"]/g, "_");
    return new Response(fileResponse.body, {
      headers: {
        "Content-Type": photo.mime_type || "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeFileName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[GET /api/gallery/download] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to download the photo." },
      { status: 500 },
    );
  }
}
