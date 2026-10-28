import { businessList } from '@/lib/backend/business';
export const GET = (req: Request) => businessList(req, 'notifications');
