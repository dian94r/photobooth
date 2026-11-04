'use client';
import { useNavigationData } from '@/components/layout/navigation-feedback';

import { useState } from 'react';
import type { Json } from '@photobooth/database';
import { z } from '@photobooth/validation';
import { Button } from '@/components/ui/button';
import { downloadCsv, fieldClass, LoadState, Pagination, timestamp, useRemote } from '@/components/analytics/business-ui';

type Audit = { id: string; actor_email: string | null; action: string; entity_type: string; entity_id: string; payload: Json; created_at: string };
type AuditPage = { audit_logs: Audit[]; total: number; page: number; limit: number };
const filtersSchema = z.object({ search: z.string().max(100), action: z.string().max(80), entity_type: z.string().max(80), from: z.string().date().or(z.literal('')), to: z.string().date().or(z.literal('')) }).refine(value => !value.from || !value.to || value.from <= value.to, 'Start date must be before end date');

// Defense in depth for disclosures/exports; the API must redact secrets before sending data.
function redact(value: Json): Json {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, /token|secret|password|authorization|signed.?url|image_url|storage_path/i.test(key) ? '[REDACTED]' : child === undefined ? null : redact(child)]));
  if (typeof value === 'string' && (/\/gallery\/|[?&](token|signature)=/i.test(value))) return '[REDACTED]';
  return value;
}

export function AuditLogsContent() {
  const [filters, setFilters] = useState({ search: '', action: '', entity_type: '', from: '', to: '' });
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [validationError, setValidationError] = useState('');
  const { data, error, loading, reload } = useRemote<AuditPage>(`/api/audit-logs?page=${page}&limit=20${query ? `&${query}` : ''}`);
  useNavigationData({ loading, error, hasData: data !== null });
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-bold">Audit logs</h1><p className="mt-1 text-sm text-muted-foreground">Tenant activity history. Sensitive payload fields are redacted.</p></div><Button variant="outline" disabled={loading || !data?.audit_logs.length} onClick={() => {
      if (!data) return; downloadCsv(`audit-logs-page-${page}.csv`, [['Created at', 'Actor', 'Action', 'Entity', 'Entity ID', 'Details'], ...data.audit_logs.map(row => [row.created_at, row.actor_email, row.action, row.entity_type, row.entity_id, JSON.stringify(redact(row.payload))])]);
    }}>Export current page CSV</Button></header>
    <form className="grid items-end gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={event => {
      event.preventDefault(); const parsed = filtersSchema.safeParse(filters); if (!parsed.success) { setValidationError(parsed.error.issues[0].message); return; }
      setValidationError(''); const params = new URLSearchParams(); Object.entries(parsed.data).forEach(([key, value]) => {
        if (!value) return;
        params.set(key, key === 'from' ? new Date(`${value}T00:00:00Z`).toISOString() : key === 'to' ? new Date(Date.parse(`${value}T00:00:00Z`) + 86400000).toISOString() : value);
      }); setPage(1); setQuery(params.toString());
    }}>
      <label className="text-sm">Search actions<input className={fieldClass} maxLength={100} value={filters.search} onChange={event => setFilters({ ...filters, search: event.target.value })} placeholder="Action contains..." /></label>
      <label className="text-sm">Action<input className={fieldClass} maxLength={80} value={filters.action} onChange={event => setFilters({ ...filters, action: event.target.value })} placeholder="Exact action (optional)" /></label>
      <label className="text-sm">Entity type<input className={fieldClass} maxLength={80} value={filters.entity_type} onChange={event => setFilters({ ...filters, entity_type: event.target.value })} placeholder="Exact entity type (optional)" /></label>
      <label className="text-sm">From (UTC)<input type="date" className={fieldClass} value={filters.from} onChange={event => setFilters({ ...filters, from: event.target.value })} /><span className="text-xs text-muted-foreground">Midnight local → UTC</span></label>
      <label className="text-sm">Through (UTC)<input type="date" className={fieldClass} value={filters.to} onChange={event => setFilters({ ...filters, to: event.target.value })} /><span className="text-xs text-muted-foreground">Midnight local → UTC (exclusive)</span></label>
      <Button type="submit" disabled={loading}>Apply filters</Button>
    </form>
    {validationError && <p role="alert" className="text-error">{validationError}</p>}
    <LoadState loading={loading && !data} error={error} empty={!!data && !data.audit_logs.length} reload={reload} noun="audit records" />
    {!!data?.audit_logs.length && <div className="overflow-x-auto rounded-2xl border border-border bg-surface"><table className="w-full text-left text-sm"><caption className="sr-only">Audit records for current page</caption><thead><tr>{['Time', 'Actor', 'Action / Entity', 'Details'].map(label => <th key={label} className="p-4">{label}</th>)}</tr></thead><tbody>{data.audit_logs.map(row => <tr key={row.id} className="border-t border-border align-top"><td className="whitespace-nowrap p-4">{timestamp(row.created_at)}</td><td className="p-4">{row.actor_email || 'System'}</td><td className="p-4"><p className="font-medium">{row.action}</p><p className="text-muted-foreground">{row.entity_type}</p><p className="mt-1 break-all font-mono text-xs text-muted-foreground">{row.entity_id}</p></td><td className="p-4"><details><summary className="cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">View redacted JSON</summary><pre className="mt-2 max-h-72 max-w-lg overflow-auto whitespace-pre-wrap break-all rounded-xl bg-surface-muted p-3 text-xs">{JSON.stringify(redact(row.payload), null, 2)}</pre></details></td></tr>)}</tbody></table></div>}
    {data && <Pagination page={page} total={data.total} limit={20} busy={loading} onPage={setPage} />}
    <Button variant="outline" disabled={loading} onClick={reload}>Refresh audit logs</Button>
  </div>;
}
