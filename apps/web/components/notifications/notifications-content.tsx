'use client';
import { useNavigationData } from '@/components/layout/navigation-feedback';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { fieldClass, LoadState, Pagination, request, timestamp, useRemote } from '@/components/analytics/business-ui';

type Notification = { id: string; title: string; body: string; entity_type: string; entity_id: string | null; read_at: string | null; created_at: string };
type NotificationPage = { notifications: Notification[]; total: number; unread_count: number };
function internalHref(notification: Notification) {
  const routes: Record<string, string> = { sessions: 'sessions', orders: 'orders', customers: 'customers', packages: 'packages', events: 'events', galleries: 'galleries' };
  const route = routes[notification.entity_type];
  return route && notification.entity_id && /^[0-9a-f-]{36}$/i.test(notification.entity_id) ? `/dashboard/${route}/${notification.entity_id}` : null;
}

export function NotificationsContent() {
  const [unread, setUnread] = useState(false); const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(''); const [actionError, setActionError] = useState(''); const [message, setMessage] = useState('');
  const { data, loading, error, reload } = useRemote<NotificationPage>(`/api/notifications?page=${page}&page_size=20${unread ? '&unread=true' : ''}`);
  useNavigationData({ loading, error, hasData: data !== null });
  async function markRead(id?: string) {
    setBusy(id || 'all'); setActionError(''); setMessage('');
    try {
      await request(id ? `/api/notifications/${id}` : '/api/notifications/read-all', id ? 'PATCH' : 'POST', {});
      setMessage(id ? 'Notification marked as read.' : 'All notifications marked as read.');
      window.dispatchEvent(new Event('notifications-updated')); reload();
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Unable to update notifications'); }
    finally { setBusy(''); }
  }
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-bold">Notifications</h1><p className="mt-1 text-sm text-muted-foreground">Your persisted in-app inbox.{data ? ` ${data.unread_count.toLocaleString()} unread.` : ''}</p></div><Button variant="outline" disabled={!!busy || loading || !data?.unread_count} onClick={() => markRead()}>{busy === 'all' ? 'Marking all...' : 'Mark all as read'}</Button></header>
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-surface p-4"><label className="text-sm">Inbox filter<select className={fieldClass} value={unread ? 'unread' : 'all'} disabled={!!busy} onChange={event => { setUnread(event.target.value === 'unread'); setPage(1); }}><option value="all">All notifications</option><option value="unread">Unread only</option></select></label><Button variant="outline" onClick={reload} disabled={loading || !!busy}>Refresh inbox</Button></div>
    {message && <p role="status" className="text-sm">{message}</p>}{actionError && <p role="alert" className="text-sm text-error">{actionError}</p>}
    <LoadState loading={loading && !data} error={error} empty={!!data && !data.notifications.length} reload={reload} noun="notifications" />
    {!!data?.notifications.length && <ul className="space-y-3">{data.notifications.map(notification => {
      const href = internalHref(notification);
      return <li key={notification.id} className={`rounded-2xl border bg-surface p-5 ${notification.read_at ? 'border-border' : 'border-primary/40'}`}><div className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words font-semibold">{notification.title}</h2>{!notification.read_at && <span className="rounded-lg bg-primary/10 px-2 py-0.5 text-xs text-primary">Unread</span>}</div><p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{notification.body}</p><p className="mt-3 text-xs text-muted-foreground">{timestamp(notification.created_at)}{notification.read_at ? ` | Read ${timestamp(notification.read_at)}` : ''}</p></div><div className="flex flex-wrap gap-2">{href && <Link href={href} className="rounded-xl border border-border px-3 py-1.5 text-sm text-primary">View details</Link>}{!notification.read_at && <Button variant="outline" size="sm" disabled={!!busy} onClick={() => markRead(notification.id)}>{busy === notification.id ? 'Saving...' : 'Mark as read'}</Button>}</div></div></li>;
    })}</ul>}
    {data && <Pagination page={page} total={data.total} limit={20} busy={loading || !!busy} onPage={setPage} />}
  </div>;
}
