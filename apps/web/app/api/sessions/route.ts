import { NextResponse } from "next/server";
import { createServerClient, requireAuth } from "@/lib/supabase/server";
import { startSessionSchema } from "@photobooth/validation";
import { generateSessionCode } from "@photobooth/shared";

export async function GET() {
  try {
    const { supabase } = await requireAuth();
    const { data, error } = await supabase
      .from("sessions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ sessions: data });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAuth();
    const body = await req.json();
    const validated = startSessionSchema.parse(body);
    const sessionCode = generateSessionCode();

    const supabase = createServerClient();
    const { data, error } = await supabase
      .from("sessions")
      .insert({
        ...validated,
        tenant_id: "11111111-1111-1111-1111-111111111111",
        session_code: sessionCode,
        status: "READY",
        total_photos: 3,
        completed_photos: 0,
      } as any)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ session: data }, { status: 201 });
  } catch (err) {
    if ((err as Error).message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 400 },
    );
  }
}
