import { NextResponse } from "next/server";
import { createServerClient, requireAuth } from "@/lib/supabase/server";
import { createEventSchema } from "@photobooth/validation";

export async function GET() {
  try {
    const { supabase } = await requireAuth();
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ events: data });
  } catch (err) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAuth();
    const body = await req.json();
    const validated = createEventSchema.parse(body);

    const supabase = createServerClient();
    const { data, error } = await supabase
      .from("events")
      .insert({
        ...validated,
        tenant_id: "11111111-1111-1111-1111-111111111111", // Demo tenant
      } as any)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ event: data }, { status: 201 });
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
