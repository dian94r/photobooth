import { businessWrite } from '@/lib/backend/business';
export const POST = (req: Request, { params }: { params: { id: string } }) => businessWrite(req, 'galleries', 'regenerate', params.id);
