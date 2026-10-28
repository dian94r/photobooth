import { NextResponse } from 'next/server';
import { apiError, requirePermission, uuid } from '@/lib/backend/operations';
import { createPrintRequest } from '@/lib/backend/print';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    await requirePermission('reprint.write');
    const body = await req.json();
    return NextResponse.json(await createPrintRequest({ ...body, session_id: uuid.parse(params.id) }, true), { status: 202 });
  } catch (error) { return apiError(error); }
}
