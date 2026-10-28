import { businessWrite } from '@/lib/backend/business';
export const POST = (req: Request) => businessWrite(req, 'notifications', 'read-all');
