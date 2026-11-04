'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useNavigationError } from '@/components/layout/navigation-feedback';

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const retry = useNavigationError(error);
  return <Card role="alert" className="space-y-3 border-error/30"><h2 className="text-lg font-semibold">Halaman belum dapat dimuat</h2><p className="text-sm text-foreground-secondary">Coba muat halaman ini kembali. Navigasi lain tetap dapat digunakan.</p><Button variant="outline" onClick={() => retry(reset)}>Coba lagi</Button></Card>;
}
