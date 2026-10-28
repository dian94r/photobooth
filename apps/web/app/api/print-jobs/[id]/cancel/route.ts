import { NextResponse } from 'next/server';
import { apiError, mutate, uuid } from '@/lib/backend/operations';

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try { return NextResponse.json({ success: true, print_job: await mutate('cancel', 'print_jobs', uuid.parse(params.id), {}) }); }
  catch (error) { return apiError(error); }
}
