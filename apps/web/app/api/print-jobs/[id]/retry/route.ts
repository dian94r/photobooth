import { NextResponse } from 'next/server';
import { apiError, mutate, uuid } from '@/lib/backend/operations';

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try { return NextResponse.json({ print_job: await mutate('retry', 'print_jobs', uuid.parse(params.id), {}) }); }
  catch (error) { return apiError(error); }
}
