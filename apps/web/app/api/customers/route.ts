import { businessList, businessWrite } from '@/lib/backend/business';
export const GET = (req: Request) => businessList(req, 'customers');
export const POST = (req: Request) => businessWrite(req, 'customers', 'create');
