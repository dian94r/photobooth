import { businessList, businessWrite } from '@/lib/backend/business';
export const GET = (req: Request) => businessList(req, 'orders');
export const POST = (req: Request) => businessWrite(req, 'orders', 'create');
