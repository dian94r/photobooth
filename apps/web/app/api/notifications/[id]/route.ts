import { businessWrite } from '@/lib/backend/business';
export const PATCH = (req: Request, { params }: { params: { id: string } }) => businessWrite(req, 'notifications', 'read', params.id);
