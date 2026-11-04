import { getMockPayment } from '@/lib/backend/mock-payments';

export const GET = (_request: Request, { params }: { params: { id: string } }) => getMockPayment(params.id);
