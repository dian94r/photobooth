'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button, getButtonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { SubscriptionSummary } from '@/components/dashboard/subscription-summary';
import { formatPrice, PRICING_PLANS } from '@/lib/pricing';

type PaymentStatus = 'PAID' | 'FAILED' | 'PENDING' | 'CANCELLED' | 'EXPIRED';
type ActivationStatus = 'NOT_PAID' | 'PENDING_ACTIVATION' | 'ACTIVE' | 'LEGACY_REVIEW';
type Plan = {
  plan_key: string; display_name: string; amount_minor: number | null; currency: string;
  max_stations: number | null; max_events: number | null; feature_printer: boolean;
  feature_advanced_analytics: boolean; feature_team: boolean; eligible: boolean;
};
type Subscription = {
  id: string; plan_key: string; status: string; payment_source: string | null;
  payment_verified: boolean; current_period_end: string | null; expires_at: string | null;
};
type Transaction = {
  id: string; plan_key: string; plan_name: string; amount_minor: number; currency: string;
  period_days: number; status: PaymentStatus; expires_at: string; paid_at: string | null;
  created_at: string; subscription_id: string | null; activation_status: ActivationStatus;
  activated_by: string | null; activated_at: string | null;
};
type OverviewResponse = {
  test_mode: true;
  overview: { enabled: true; environment: string; period_days: number; checkout_ttl_minutes: number;
    activation_mode: 'replace_from_activation'; plans: Plan[]; can_activate: boolean;
    subscription: Subscription | null; transactions: Transaction[] };
};
type DetailResponse = { test_mode: true; transaction: Transaction; subscription: Subscription | null; can_activate: boolean; can_simulate: boolean };
class PaymentError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(url: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET', cache: 'no-store', signal,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new PaymentError(response.status, payload?.error || 'Permintaan gagal. Coba lagi.');
  if (payload?.test_mode !== true) throw new Error('Respons test mode tidak valid. Kontrol pembayaran tidak tersedia.');
  return payload as T;
}

function price(amount: number | null, currency: string) {
  if (amount === null) return 'Custom / belum dikonfigurasi';
  if (currency === 'IDR') return formatPrice(amount, 'monthly');
  const formatter = new Intl.NumberFormat('id-ID', { style: 'currency', currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amount / (10 ** digits));
}
function date(value: string | null) {
  return value ? new Date(value).toLocaleString('id-ID') : '-';
}
function Status({ status }: { status: PaymentStatus }) {
  return <Badge variant={status === 'PENDING' ? 'warning' : 'outline'}>Pembayaran: {status}</Badge>;
}
function Activation({ transaction }: { transaction: Transaction }) {
  const labels: Record<ActivationStatus, string> = { NOT_PAID: 'Belum dibayar', PENDING_ACTIVATION: 'Menunggu persetujuan admin', ACTIVE: 'Aktivasi disetujui', LEGACY_REVIEW: 'Perlu review transaksi lama; tidak dapat diaktifkan di sini' };
  return <div className="space-y-1 text-sm"><Badge variant={transaction.activation_status === 'ACTIVE' ? 'success' : 'warning'}>Aktivasi: {labels[transaction.activation_status]}</Badge>{transaction.activated_at && <p className="text-xs text-foreground-secondary">Disetujui: {date(transaction.activated_at)}</p>}{transaction.activated_by && <p className="break-all text-xs text-foreground-secondary">Admin: {transaction.activated_by}</p>}</div>;
}
function CurrentSubscription({ subscription }: { subscription: Subscription | null }) {
  return <Card className="space-y-3 border-border">
    <h2 className="text-lg font-bold">Subscription saat ini</h2>
    {subscription ? <>
      <div className="flex flex-wrap items-center gap-3"><strong>{subscription.plan_key}</strong><Badge>{subscription.status}</Badge></div>
      <dl className="grid gap-3 text-sm text-foreground-secondary sm:grid-cols-2">
        <div><dt>Sumber pembayaran (database)</dt><dd className="break-words font-medium text-foreground">{subscription.payment_source ?? 'Tidak tercatat'}</dd></div>
        <div><dt>Verifikasi pembayaran (database)</dt><dd>{subscription.payment_source === 'mock_payment' ? 'Simulasi; bukan verifikasi gateway' : subscription.payment_verified ? 'Terverifikasi' : 'Belum terverifikasi'}</dd></div>
        <div><dt>Akhir periode</dt><dd>{date(subscription.current_period_end)}</dd></div>
        <div><dt>Kedaluwarsa</dt><dd>{date(subscription.expires_at)}</dd></div>
      </dl>
    </> : <p className="text-sm text-foreground-secondary">Belum ada subscription tenant.</p>}
    <p className="text-xs text-foreground-muted">Status ini dibaca dari subscription server, bukan URL atau pilihan simulasi. Pembayaran mock bukan bukti uang nyata diterima.</p>
  </Card>;
}

export function MockPaymentContent({ transactionId, initialPlan, billing = 'monthly' }: { transactionId?: string; initialPlan?: string; billing?: string }) {
  const router = useRouter();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [approvals, setApprovals] = useState<Transaction[]>([]);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const initialReviewOpened = useRef<string | null>(null);
  const unsupportedBilling = billing !== 'monthly';
  const submitting = useRef(false);
  const keys = useRef<Record<string, string>>({});
  const review = useRef<HTMLDivElement>(null);
  const base = '/api/subscription/mock-payments';
  const hasData = transactionId ? detail?.transaction.id === transactionId : overview !== null;
  useNavigationData({ loading, error, hasData });

  useEffect(() => {
    if (selected && !loading) review.current?.focus();
  }, [selected, loading]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const load = async () => {
      try {
        if (transactionId) {
          const result = await request<DetailResponse>(`${base}/${encodeURIComponent(transactionId)}`, undefined, controller.signal);
          if (controller.signal.aborted) return;
          setDetail(result);
        } else {
          const result = await request<OverviewResponse>(base, undefined, controller.signal);
          if (controller.signal.aborted) return;
          setOverview(result);
          setApprovals([]);
          setApprovalError(null);
          if (result.overview.can_activate === true) {
            try {
              const queue = await request<{ test_mode: true; transactions: Transaction[] }>(`${base}/approvals`, undefined, controller.signal);
              if (controller.signal.aborted) return;
              setApprovals(queue.transactions);
            } catch (failure) {
              if (!controller.signal.aborted) setApprovalError(failure instanceof Error ? failure.message : 'Antrean persetujuan tidak dapat dimuat.');
            }
          }
        }
        if (controller.signal.aborted) return;
        setNeedsRefresh(false);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure : new Error('Tidak dapat memuat pembayaran.'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [transactionId, revision]);

  useEffect(() => {
    if (!overview || loading || !initialPlan || unsupportedBilling || initialReviewOpened.current === `${initialPlan}:${billing}`) return;
    initialReviewOpened.current = `${initialPlan}:${billing}`;
    const plan = overview.overview.plans.find(item => item.plan_key === initialPlan);
    if (plan) setSelected(plan);
    else setActionError('Paket yang diminta tidak tersedia dalam katalog server. Pilih paket yang tersedia.');
  }, [overview, loading, initialPlan, billing, unsupportedBilling]);

  async function createCheckout() {
    if (!selected || !selected.eligible || selected.amount_minor === null || submitting.current || unsupportedBilling) return;
    submitting.current = true;
    setBusy(true);
    setActionError(null);
    try {
      // Retain the same key after an ambiguous network failure, including repeated review of this plan.
      const key = keys.current[selected.plan_key] ?? crypto.randomUUID();
      keys.current[selected.plan_key] = key;
      const result = await request<{ test_mode: true; transaction: Transaction }>(base, { plan_key: selected.plan_key, idempotency_key: key });
      router.push(`/dashboard/subscription/mock-checkout/${encodeURIComponent(result.transaction.id)}`);
    } catch (failure) {
      handleActionError(failure);
      submitting.current = false;
      setBusy(false);
    }
  }

  function handleActionError(failure: unknown) {
    const caught = failure instanceof Error ? failure : new Error('Permintaan gagal.');
    if (caught instanceof PaymentError && [401, 403, 404, 503].includes(caught.status)) setError(caught);
    else setActionError(caught.message);
  }

  async function simulate(status: PaymentStatus) {
    if (!detail || detail.can_simulate !== true || detail.transaction.status !== 'PENDING' || submitting.current || needsRefresh) return;
    submitting.current = true;
    setBusy(true);
    setActionError(null);
    try {
      setDetail(await request<DetailResponse>(`${base}/${encodeURIComponent(detail.transaction.id)}/simulate`, { status }));
    } catch (failure) {
      handleActionError(failure);
      // A lost response may have committed. Read server state before offering another mutation.
      setNeedsRefresh(true);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function activate(transaction: Transaction) {
    const allowed = transactionId ? detail?.can_activate === true : overview?.overview.can_activate === true;
    if (!allowed || transaction.status !== 'PAID' || transaction.activation_status !== 'PENDING_ACTIVATION' || submitting.current || needsRefresh) return;
    if (!window.confirm(`Setujui aktivasi ${transaction.plan_name}? Periode ${transaction.period_days} hari dimulai saat admin menyetujui dan mengganti periode lama tanpa carryforward atau prorata.`)) return;
    submitting.current = true;
    setBusy(true);
    setActionError(null);
    try {
      const result = await request<DetailResponse>(`${base}/${encodeURIComponent(transaction.id)}/activate`, {});
      if (transactionId) setDetail(result);
      else {
        setApprovals(current => current.filter(item => item.id !== transaction.id));
        setOverview(current => current ? { ...current, overview: { ...current.overview,
          subscription: result.subscription, can_activate: result.can_activate,
          transactions: current.overview.transactions.map(item => item.id === result.transaction.id ? result.transaction : item),
        } } : current);
        setRevision(value => value + 1);
      }
    } catch (failure) {
      handleActionError(failure);
      setNeedsRefresh(true);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (loading && !hasData) return <DashboardSkeleton variant={transactionId ? 'detail' : 'subscription'} />;
  if (error) {
    const status = error instanceof PaymentError ? error.status : null;
    const disabled = status === 404 && error.message === 'Mock payment is disabled';
    return <div className="space-y-4">
      {!transactionId && disabled && <SubscriptionSummary />}
      <Card className="space-y-3 border-border" role={disabled ? 'status' : 'alert'}>
        <h2 className="font-semibold">{disabled ? 'Pembayaran uji tidak tersedia' : status === 401 ? 'Login diperlukan' : status === 403 ? 'Akses tidak diizinkan' : status === 503 ? 'Konfigurasi pembayaran uji belum lengkap' : status === 404 ? 'Checkout tidak ditemukan' : 'Pembayaran tidak dapat dimuat'}</h2>
        <p className="text-sm text-foreground-secondary">{disabled ? 'Test mode dinonaktifkan. Tidak ada kontrol pembayaran uji yang tersedia.' : status === 503 ? `Admin perlu melengkapi konfigurasi server. ${error.message}` : error.message}</p>
        {status === 401 ? <Link className={getButtonClasses('outline', 'default')} href="/login">Login</Link> : !disabled && status !== 403 && <Button variant="outline" onClick={() => setRevision(value => value + 1)}>Coba muat ulang</Button>}
      </Card>
    </div>;
  }

  return <div className="space-y-6" aria-busy={busy}>
    <Card className="space-y-2 border-warning/40 bg-warning/5">
      <Badge variant="warning">TEST MODE</Badge>
      <h2 className="text-lg font-bold">Simulasi subscription, bukan pembayaran nyata</h2>
      <p className="text-sm text-foreground-secondary">Tidak ada uang yang ditagih. Simulasi PAID hanya mencatat pembayaran uji, bukan mengaktifkan paket. Tunggu persetujuan admin. Subscription aktif yang sudah ada tidak berubah saat PAID. Pembelian tidak mengubah role akun menjadi admin.</p>
      {overview && !transactionId && <p className="text-sm text-foreground-secondary">Environment: {overview.overview.environment}. Periode uji: {overview.overview.period_days} hari. Checkout berlaku {overview.overview.checkout_ttl_minutes} menit. Periode dimulai saat admin menyetujui aktivasi dan mengganti periode lama, tanpa carryforward atau prorata.</p>}
    </Card>

    <CurrentSubscription subscription={transactionId ? detail?.subscription ?? null : overview?.overview.subscription ?? null} />

    {actionError && <div role="alert" className="rounded-xl border border-error/30 bg-error/5 p-4 text-sm text-error">{actionError}{needsRefresh && <p className="mt-2">Muat ulang status server sebelum mencoba tindakan lagi.</p>}</div>}

    {transactionId && detail ? <>
      <Card className="space-y-5 border-border">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{detail.transaction.plan_name}</h2><p className="mt-1 break-all text-xs text-foreground-muted">{detail.transaction.id}</p></div><Status status={detail.transaction.status} /></div>
        <Activation transaction={detail.transaction} />
        <p className="text-2xl font-bold tabular-nums">{price(detail.transaction.amount_minor, detail.transaction.currency)} <span className="text-sm font-normal text-foreground-secondary">/ {detail.transaction.period_days} hari</span></p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-foreground-secondary">Dibuat</dt><dd>{date(detail.transaction.created_at)}</dd></div>
          <div><dt className="text-foreground-secondary">Batas checkout</dt><dd>{date(detail.transaction.expires_at)}</dd></div>
          <div><dt className="text-foreground-secondary">Dibayar (simulasi)</dt><dd>{date(detail.transaction.paid_at)}</dd></div>
        </dl>
        <p className="text-sm text-foreground-secondary">PAID tetap memerlukan persetujuan admin. Status subscription di atas selalu mengikuti respons server. Aktivasi mengganti periode dari waktu persetujuan, tanpa carryforward atau prorata.</p>
        {detail.can_simulate === true && <div className="flex flex-wrap gap-2">{([{ status: 'PAID', label: 'SUCCESS (PAID)' }, { status: 'FAILED', label: 'FAILED' }, { status: 'PENDING', label: 'PENDING' }, { status: 'CANCELLED', label: 'CANCEL (CANCELLED)' }] as const).map(({ status, label }) => <Button key={status} variant={status === 'PAID' ? 'primary' : 'outline'} disabled={busy || needsRefresh || detail.transaction.status !== 'PENDING'} onClick={() => void simulate(status)}>Simulasi {label}</Button>)}</div>}
        {detail.can_activate === true && detail.transaction.status === 'PAID' && detail.transaction.activation_status === 'PENDING_ACTIVATION' && <Button disabled={busy || needsRefresh} onClick={() => void activate(detail.transaction)}>Setujui aktivasi</Button>}
        {detail.transaction.status !== 'PENDING' && <p role="status" className="text-sm text-foreground-secondary">Transaksi sudah final. Simulasi dinonaktifkan; buat checkout baru untuk mencoba lagi.</p>}
        <div className="flex flex-wrap gap-3"><Button variant="secondary" disabled={busy} onClick={() => { setActionError(null); setRevision(value => value + 1); }}>Muat ulang status</Button><Link className={getButtonClasses('outline', 'default')} href="/dashboard/subscription">Kembali ke paket</Link></div>
      </Card>
    </> : overview && <>
      {unsupportedBilling && <Card role="alert" className="space-y-3 border-warning/40"><h2 className="font-bold">Checkout tahunan tidak tersedia dalam test mode</h2><p className="text-sm text-foreground-secondary">Pilihan billing {billing} tidak diubah otomatis menjadi bulanan. Tidak ada checkout yang dibuat. Pilih mode bulanan / periode uji secara eksplisit untuk melanjutkan.</p><a className={getButtonClasses('outline', 'default')} href={`/dashboard/subscription?${new URLSearchParams({ ...(initialPlan ? { plan: initialPlan } : {}), billing: 'monthly' })}`}>Pilih bulanan / periode uji</a></Card>}
      {overview.overview.can_activate === true && <section aria-labelledby="approvals-title" className="space-y-4">
        <h2 id="approvals-title" className="text-xl font-bold">Antrean persetujuan admin</h2>
        {approvalError ? <Card role="alert" className="space-y-3 border-border">
          <p>{approvalError}</p><Button variant="outline" disabled={busy} onClick={() => setRevision(value => value + 1)}>Muat ulang antrean</Button>
        </Card> : !approvals.length ? <Card className="border-border text-sm text-foreground-secondary">Tidak ada transaksi yang menunggu review admin.</Card> : <ul className="space-y-3">{approvals.map(transaction => <li key={transaction.id}>
          <Card className="space-y-3 border-border">
            <Link className="break-all font-semibold text-primary hover:underline" href={`/dashboard/subscription/mock-checkout/${encodeURIComponent(transaction.id)}`}>{transaction.plan_name}: {transaction.id}</Link>
            <Status status={transaction.status} /><Activation transaction={transaction} />
            <p className="text-sm text-foreground-secondary">Dibayar (simulasi): {date(transaction.paid_at)}</p>
            {transaction.status === 'PAID' && transaction.activation_status === 'PENDING_ACTIVATION' && <Button disabled={busy || needsRefresh} onClick={() => void activate(transaction)}>Setujui aktivasi</Button>}
          </Card>
        </li>)}</ul>}
      </section>}
      <section aria-labelledby="mock-plans-title" className="space-y-4">
        <h2 id="mock-plans-title" className="text-xl font-bold">Pilih paket untuk diuji</h2>
        {!overview.overview.plans.length && <p className="text-sm text-foreground-secondary">Belum ada paket yang dikonfigurasi untuk test mode.</p>}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{overview.overview.plans.map(plan => {
          const description = PRICING_PLANS.find(item => item.name.toLowerCase() === plan.display_name.toLowerCase())?.description;
          return <Card key={plan.plan_key} className="flex flex-col gap-4 border-border">
            <div><h3 className="text-lg font-bold">{plan.display_name}</h3>{description && <p className="mt-1 text-sm text-foreground-secondary">{description}</p>}</div>
            <div><p className="text-2xl font-bold tabular-nums">{price(plan.amount_minor, plan.currency)}</p><p className="text-sm text-foreground-secondary">Per {overview.overview.period_days} hari</p></div>
            <ul className="flex-1 space-y-2 text-sm text-foreground-secondary">
              <li>Station: {plan.max_stations ?? 'Unlimited'}</li><li>Events: {plan.max_events ?? (plan.plan_key === 'starter' ? 'Terbatas; kuota belum dikonfigurasi' : 'Unlimited')}</li>
              <li>Printer: {plan.feature_printer ? 'Termasuk' : 'Tidak termasuk'}</li>
              <li>Advanced analytics: {plan.feature_advanced_analytics ? 'Termasuk' : 'Tidak termasuk'}</li>
              <li>Team management: {plan.feature_team ? 'Termasuk' : 'Tidak termasuk'}</li>
            </ul>
            <Button variant="outline" disabled={unsupportedBilling || !plan.eligible || plan.amount_minor === null || busy || selected !== null} onClick={() => { setSelected(plan); setActionError(null); }}>Review paket</Button>
            {(!plan.eligible || plan.amount_minor === null) && <p className="text-xs text-foreground-muted">Paket custom atau belum memenuhi konfigurasi checkout. Pembayaran uji tidak tersedia.</p>}
          </Card>;
        })}</div>
      </section>

      {selected && <Card ref={review} tabIndex={-1} className="space-y-4 border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" role="region" aria-labelledby="review-title">
        <h2 id="review-title" className="text-lg font-bold">Konfirmasi checkout uji</h2>
        <p>{selected.display_name}: <strong>{price(selected.amount_minor, selected.currency)}</strong> untuk {overview.overview.period_days} hari.</p>
        <p className="text-sm text-foreground-secondary">Checkout berlaku {overview.overview.checkout_ttl_minutes} menit. PAID tidak mengaktifkan paket. Periode uji baru dimulai saat admin menyetujui aktivasi dan mengganti periode lama tanpa carryforward atau prorata.</p>
        {(!selected.eligible || selected.amount_minor === null) && <p role="alert" className="text-sm text-foreground-secondary">Paket ini tidak tersedia untuk checkout uji berdasarkan katalog server.</p>}
        <div className="flex flex-wrap gap-3"><Button disabled={busy || unsupportedBilling || !selected.eligible || selected.amount_minor === null} onClick={() => void createCheckout()}>{busy ? 'Membuat checkout...' : actionError ? 'Coba checkout lagi' : 'Buat checkout uji'}</Button><Button variant="outline" disabled={busy} onClick={() => { setSelected(null); setActionError(null); }}>Batal</Button></div>
      </Card>}

      <section aria-labelledby="mock-history-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="mock-history-title" className="text-xl font-bold">50 transaksi uji terakhir</h2><Button variant="outline" size="sm" disabled={busy || selected !== null} onClick={() => setRevision(value => value + 1)}>Perbarui</Button></div>
        {!overview.overview.transactions.length ? <Card className="border-border text-sm text-foreground-secondary">Belum ada transaksi uji. Pilih paket dan konfirmasi checkout untuk memulai.</Card> : <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">{overview.overview.transactions.map(transaction => <li key={transaction.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="min-w-0 space-y-1"><Link className="break-all font-semibold text-primary underline-offset-4 hover:underline" href={`/dashboard/subscription/mock-checkout/${encodeURIComponent(transaction.id)}`}>{transaction.plan_name}</Link><p className="text-sm tabular-nums">{price(transaction.amount_minor, transaction.currency)} / {transaction.period_days} hari</p><p className="text-xs text-foreground-muted">{date(transaction.created_at)}</p><p className="break-all text-xs text-foreground-muted">{transaction.id}</p></div><div className="min-w-0 space-y-2"><Status status={transaction.status} /><Activation transaction={transaction} /></div>
        </li>)}</ul>}
      </section>
    </>}
  </div>;
}
