import { businessDetail, businessWrite } from '@/lib/backend/business';
export const GET = (_req: Request, { params }: { params: { id: string } }) => businessDetail('orders', params.id);
export const PATCH = (req: Request, { params }: { params: { id: string } }) => businessWrite(req, 'orders', 'update', params.id);
