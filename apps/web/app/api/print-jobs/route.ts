import { NextResponse } from "next/server";
import { createServerClient, requireAuth } from "@/lib/supabase/server";
import { createPrintJobSchema } from "@photobooth/validation";

export async function GET() {
  try {
    const { supabase } = await requireAuth();
    const { data, error } = await supabase
      .from("print_jobs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ print_jobs: data });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAuth();
    const body = await req.json();
    const validated = createPrintJobSchema.parse(body);

    const supabase = createServerClient();

    // Check idempotency
    const { data: existing } = await supabase
      .from("print_jobs")
      .select("*")
      .eq("idempotency_key", validated.idempotency_key)
      .single();

    if (existing) {
      return NextResponse.json(
        { message: "Idempotent duplicate ignored", print_job: existing },
        { status: 200 },
      );
    }

    const { data: newJob, error } = await supabase
      .from("print_jobs")
      .insert({
        ...validated,
        tenant_id: "11111111-1111-1111-1111-111111111111",
        status: "QUEUED",
      } as any)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ print_job: newJob }, { status: 201 });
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
