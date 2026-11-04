import { activateMockPayment } from '@/lib/backend/mock-payments';

export const POST = (request: Request, { params }: { params: { id: string } }) => activateMockPayment(request, params.id);
