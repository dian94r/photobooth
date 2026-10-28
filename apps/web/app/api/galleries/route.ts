import { businessList, businessWrite } from '@/lib/backend/business';
export const GET = (req: Request) => businessList(req, 'galleries');
export const POST = (req: Request) => businessWrite(req, 'galleries', 'issue');
