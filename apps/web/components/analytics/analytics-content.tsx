'use client';

import { useState } from 'react';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { z } from '@photobooth/validation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EventFilter, fieldClass, LoadState, useRemote, utcDateRange, timestamp } from './business-ui';

const metrics = [
  ['sessions', 'Sessions'], ['orders', 'Orders'], ['prints', 'Printed copies (recorded)'], ['reprints', 'Reprint requests'],
  ['gallery_views', 'Gallery views'], ['gallery_downloads', 'Gallery downloads'],
] as const;
type Counts = Record<typeof metrics[number][0], number>;
type Analytics = { counts: Counts; revenue_by_currency: { currency: string; total_minor: string }[]; financial_access: boolean; gallery_views_available: boolean; gallery_views_since: string | null; timeseries: (Counts & { date: string })[] };

function dateInput(date: Date) { return date.toISOString().slice(0, 10); }
const filtersSchema = z.object({ from: z.string().date(), to: z.string().date(), event_id: z.string().uuid().or(z.literal('')) }).refine(value => value.from <= value.to, 'Start date must be before end date').refine(value => Date.parse(value.to) - Date.parse(value.from) < 366 * 86400000, 'Choose at most 366 days');

export function AnalyticsContent({ canViewFinancials }: { canViewFinancials: boolean }) {
  const [filters, setFilters] = useState(() => ({ from: dateInput(new Date(Date.now() - 29 * 86400000)), to: dateInput(new Date()), event_id: '' }));
  const [query, setQuery] = useState(() => new URLSearchParams(utcDateRange(filters.from, filters.to)).toString());
  const [validationError, setValidationError] = useState('');
  const [showTable, setShowTable] = useState(false);
  const { data, loading, error, reload } = useRemote<Analytics>(`/api/analytics?${query}`);
  useNavigationData({ loading, error, hasData: data !== null });
  const max = Math.max(1, ...(data?.timeseries.flatMap(row => [row.sessions, row.prints]) ?? []));
  const series = data?.timeseries ?? [];
  const visibleMetrics = canViewFinancials && data?.financial_access ? metrics : metrics.filter(([key]) => key !== 'orders');

  return <div className="space-y-6">
    <header><h1 className="text-2xl font-bold">Analytics</h1><p className="mt-1 text-sm text-muted-foreground">Recorded activity in your tenant. Printed copies reflect database job status, not independently verified physical delivery.</p></header>
    <form className="grid items-end gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={event => {
      event.preventDefault(); const parsed = filtersSchema.safeParse(filters);
      if (!parsed.success) { setValidationError(parsed.error.issues[0].message); return; }
      setValidationError(''); const params = new URLSearchParams(utcDateRange(filters.from, filters.to)); if (filters.event_id) params.set('event_id', filters.event_id); setQuery(params.toString());
    }}>
      <label className="text-sm">From (UTC)<input required type="date" className={fieldClass} value={filters.from} onChange={event => setFilters({ ...filters, from: event.target.value })} /><span className="text-xs text-muted-foreground">Midnight local → UTC</span></label>
      <label className="text-sm">Through (UTC)<input required type="date" className={fieldClass} value={filters.to} onChange={event => setFilters({ ...filters, to: event.target.value })} /><span className="text-xs text-muted-foreground">Midnight local → UTC (exclusive)</span></label>
      <EventFilter value={filters.event_id} onChange={event_id => setFilters({ ...filters, event_id })} />
      <Button type="submit" disabled={loading}>Apply filters</Button>
    </form>
    {validationError && <p role="alert" className="text-sm text-error">{validationError}</p>}
    <LoadState loading={loading && !data} error={error} empty={false} reload={reload} noun="analytics" />
    {data && <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visibleMetrics.map(([key, label]) => <Card key={key}><p className="text-sm text-muted-foreground">{key === 'gallery_views' ? 'Gallery views (recorded)' : label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{key === 'gallery_views' && !data.gallery_views_available ? 'Unavailable' : data.counts[key].toLocaleString()}</p></Card>)}</div>
      {!data.gallery_views_available && <p className="text-sm text-muted-foreground">Date-filtered gallery views are unavailable. Existing link counters record lifetime views, not when each view occurred.</p>}
      {data.gallery_views_available && data.gallery_views_since && <p className="text-sm text-muted-foreground">Gallery views are recorded only since {timestamp(data.gallery_views_since)}. Earlier views cannot be reconstructed from lifetime counters.</p>}
      {canViewFinancials && data.financial_access && <Card><h2 className="text-lg font-semibold">Paid revenue by currency</h2><p className="mt-1 text-sm text-muted-foreground">Currently paid orders, filtered by payment date. Not payment-provider settlement. Exact minor units are shown; currencies are not combined or converted.</p>{data.revenue_by_currency.length ? <dl className="mt-4 flex flex-wrap gap-8">{data.revenue_by_currency.map(row => <div key={row.currency}><dt className="text-sm text-muted-foreground">{row.currency}</dt><dd className="text-xl font-semibold tabular-nums">{BigInt(row.total_minor).toLocaleString()} minor units</dd></div>)}</dl> : <p className="mt-4 text-muted-foreground">No paid revenue in this period.</p>}</Card>}
      {(!canViewFinancials || !data.financial_access) && <p className="text-sm text-muted-foreground">Order and financial metrics are restricted to tenant administrators and platform owners.</p>}
      <Card><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Daily activity</h2><Button variant="outline" onClick={() => setShowTable(value => !value)} aria-pressed={showTable}>{showTable ? 'Show chart' : 'Show accessible table'}</Button></div>
        {!series.length ? <p className="mt-4 text-muted-foreground">No recorded activity in this period.</p> : showTable ? <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Daily recorded activity, UTC dates</caption><thead><tr><th className="p-3">Date (UTC)</th>{visibleMetrics.map(([key, label]) => <th key={key} className="p-3">{label}</th>)}</tr></thead><tbody>{series.map(row => <tr key={row.date} className="border-t border-border"><th scope="row" className="whitespace-nowrap p-3 font-medium">{row.date}</th>{visibleMetrics.map(([key]) => <td key={key} className="p-3 tabular-nums">{key === 'gallery_views' && (!data.gallery_views_available || !!data.gallery_views_since && row.date < data.gallery_views_since.slice(0, 10)) ? 'Unavailable' : row[key].toLocaleString()}</td>)}</tr>)}</tbody></table></div> : <>
          <div className="mt-4 flex gap-5 text-sm"><span className="text-primary">Sessions</span><span className="text-secondary">Printed copies (recorded)</span></div>
          <svg role="img" aria-label="Daily sessions and recorded printed copies. Use Show accessible table for all values." viewBox="0 0 800 240" className="mt-4 h-60 w-full"><line x1="24" y1="216" x2="776" y2="216" stroke="currentColor" opacity="0.2" />{series.map((row, index) => {
            const width = 752 / series.length; const x = 24 + index * width;
            return <g key={row.date}><title>{`${row.date}: ${row.sessions} sessions, ${row.prints} recorded printed copies`}</title><rect x={x + width * 0.12} y={216 - row.sessions / max * 184} width={width * 0.34} height={row.sessions / max * 184} className="fill-primary" /><rect x={x + width * 0.52} y={216 - row.prints / max * 184} width={width * 0.34} height={row.prints / max * 184} className="fill-secondary" /></g>;
          })}<text x="24" y="237" fill="currentColor" fontSize="11">{series[0].date}</text><text x="776" y="237" fill="currentColor" textAnchor="end" fontSize="11">{series[series.length - 1].date}</text><text x="24" y="20" fill="currentColor" fontSize="11">Max {max.toLocaleString()}</text></svg>
        </>}
      </Card>
      <Button variant="outline" onClick={reload} disabled={loading}>Refresh analytics</Button>
    </>}
  </div>;
}
