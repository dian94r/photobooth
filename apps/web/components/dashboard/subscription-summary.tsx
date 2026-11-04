'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CreditCard, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';

type SubscriptionResponse = { subscription: { plan_key: string; status: string; expires_at: string | null; current_period_end: string | null; payment_source: string | null } | null; plan: { display_name: string; max_stations: number | null; max_events: number | null } | null; effective: { subscriptionAuthoritative: boolean; accountActive: boolean } };

export function SubscriptionSummary() {
  const [data, setData] = useState<SubscriptionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useNavigationData({ loading, error, hasData: data !== null });
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    void fetch('/api/subscription', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (response.status === 403) return null;
        if (!response.ok) throw new Error('Unable to load subscription.');
        return response.json();
      })
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load subscription.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);
  if (loading && !data) return <DashboardSkeleton variant="subscription" />;
  if (error) return <div role="alert" className="space-y-3 rounded-2xl border border-error/30 p-5"><p>{error}</p><Button variant="outline" onClick={() => setRevision(value => value + 1)}>Try again</Button></div>;
  if (!data) return null;
  const expires = data.subscription?.expires_at ?? data.subscription?.current_period_end;
  if (data.subscription?.payment_source === 'mock_payment') return <section className="rounded-2xl border border-warning/40 bg-warning/5 p-5"><p className="text-sm font-bold text-warning">TEST MODE: subscription simulasi</p><p className="mt-2 text-sm">{data.plan?.display_name ?? data.subscription.plan_key} / {data.subscription.status}. Ini bukan pembayaran gateway.</p><p className="mt-1 text-sm text-foreground-secondary">Akses efektif: {data.effective.subscriptionAuthoritative ? 'Aktif di test mode' : 'Tidak aktif'}.{expires ? ` Berlaku sampai ${new Date(expires).toLocaleDateString('id-ID')}.` : ''}</p><Link href="/dashboard/subscription" className="mt-3 inline-flex text-sm font-semibold text-primary">Lihat transaksi uji</Link></section>;
  return <section className="rounded-2xl border border-border bg-surface p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><CreditCard className="mt-1 h-5 w-5 text-primary" /><div><p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">Subscription</p><h2 className="mt-1 text-xl font-bold">{data.plan?.display_name ?? 'Belum aktif'}</h2></div></div><span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${data.effective.subscriptionAuthoritative ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>{data.subscription?.status ?? 'INACTIVE'}</span></div><div className="mt-4 flex flex-wrap gap-4 text-sm text-foreground-secondary"><span>Station: {data.plan?.max_stations ?? 'Unlimited'}</span><span>Events: {data.plan?.max_events ?? 'Terbatas / Unlimited'}</span>{expires && <span>Berlaku sampai {new Date(expires).toLocaleDateString('id-ID')}</span>}</div>{!data.effective.subscriptionAuthoritative && <Link href="/dashboard/subscription" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">Lihat opsi renewal <ArrowUpRight className="h-4 w-4" /></Link>}</section>;
}
