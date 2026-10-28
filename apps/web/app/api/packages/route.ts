import { businessList, businessWrite } from '@/lib/backend/business';
export const GET = (req: Request) => businessList(req, 'packages');
export const POST = (req: Request) => businessWrite(req, 'packages', 'create');
