import { createMockPayment, listMockPayments } from '@/lib/backend/mock-payments';

export const GET = listMockPayments;
export const POST = createMockPayment;
