import { simulateMockPayment } from '@/lib/backend/mock-payments';

export const POST = (request: Request, { params }: { params: { id: string } }) => simulateMockPayment(request, params.id);
