'use client';
import { useNavigationData } from '@/components/layout/navigation-feedback';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { z, issueGallerySchema, updateGallerySchema } from '@photobooth/validation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { fieldClass, LoadState, request, timestamp, useRemote } from '@/components/analytics/business-ui';
import { type Gallery, type GalleryToken, tokenState, useNow } from './galleries-content';
import { useToast } from '@/components/ui/toast';

type GalleryDetail = { gallery: Gallery; photos: { id: string; signed_url: string | null; file_name: string }[]; tokens: GalleryToken[] };
type Action = 'issue' | 'regenerate' | 'revoke' | 'expiry';

export function GalleryDetailContent({ sessionId }: { sessionId: string }) {
  const { data, loading, error, reload } = useRemote<GalleryDetail>(`/api/galleries/${encodeURIComponent(sessionId)}`);
  useNavigationData({ loading, error, hasData: data !== null });
  const [retention, setRetention] = useState(''); const [expiry, setExpiry] = useState('');
  const [action, setAction] = useState<Action | null>(null); const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(''); const [actionError, setActionError] = useState('');
  const [origin, setOrigin] = useState(''); const [qrReady, setQrReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null); const now = useNow();
  const token = data?.gallery.token ?? null; const state = tokenState(token, now);
  const url = state === 'ACTIVE' && token && origin ? `${origin}/gallery/${encodeURIComponent(token.token)}` : '';
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (!url || !canvas.current) { setQrReady(false); return; }
    let current = true; setQrReady(false);
    QRCode.toCanvas(canvas.current, url, { width: 240, margin: 2, errorCorrectionLevel: 'M' }).then(() => { if (current) setQrReady(true); }).catch(() => { if (current) setActionError('QR rendering failed. Refresh to retry.'); });
    return () => { current = false; };
  }, [url]);
  const { toast } = useToast();

  function issuePayload() { return issueGallerySchema.parse({ session_id: sessionId, ...(retention.trim() ? { retention_days: Number(retention) } : {}) }); }

  function prepare(next: Action) {
    setActionError(''); setMessage('');
    try {
      if (next === 'issue' || next === 'regenerate') issuePayload();
      if (next === 'expiry') { updateGallerySchema.parse({ expires_at: new Date(expiry).toISOString() }); if (new Date(expiry).getTime() <= Date.now()) throw new Error('Expiry must be in the future.'); }
      if (next === 'revoke') z.string().uuid().parse(sessionId);
      setAction(next);
    } catch (error) { setActionError(error instanceof z.ZodError ? error.issues[0].message : error instanceof Error ? error.message : 'Invalid action'); }
  }
  async function confirm() {
    if (!action) return; setBusy(true); setActionError('');
    try {
      if (action === 'issue') await request('/api/galleries', 'POST', issuePayload());
      else if (action === 'expiry') await request(`/api/galleries/${sessionId}`, 'PATCH', updateGallerySchema.parse({ expires_at: new Date(expiry).toISOString() }));
      else await request(`/api/galleries/${sessionId}/${action}`, 'POST', action === 'regenerate' ? { retention_days: issuePayload().retention_days } : {});
      toast({ title: 'Success', description: action === 'revoke' ? 'Gallery access revoked.' : action === 'regenerate' ? 'New gallery link issued. All previous links were revoked.' : action === 'expiry' ? 'Gallery expiry updated.' : 'Gallery link is available.', variant: 'success' });
      setAction(null); reload();
    } catch (error) { toast({ title: 'Action failed', description: error instanceof Error ? error.message : 'Action failed', variant: 'error' }); }
    finally { setBusy(false); }
  }

  return <div className="space-y-6">
    <Link href="/dashboard/galleries" className="text-sm text-primary underline">Back to galleries</Link>
    <header><h1 className="text-2xl font-bold">Gallery management</h1><p className="mt-1 text-sm text-muted-foreground">Public URLs contain opaque access tokens, never session IDs. Revocation invalidates the public link; previously signed photos may remain accessible briefly.</p></header>
    <LoadState loading={loading && !data} error={error} empty={false} reload={reload} noun="gallery" />
    {data && <>
      <Card><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">{data.gallery.session_code}</h2><p className="text-sm text-muted-foreground">Session: {data.gallery.session_status}</p></div><Link href={`/dashboard/sessions/${sessionId}`} className="text-sm text-primary underline">View session</Link></div><dl className="mt-4 grid gap-4 sm:grid-cols-3"><div><dt className="text-sm text-muted-foreground">Latest link state</dt><dd className="font-medium">{state === 'UNISSUED' ? 'NOT ISSUED' : state}</dd></div><div><dt className="text-sm text-muted-foreground">Expiry</dt><dd>{timestamp(token?.expires_at ?? null)}</dd></div><div><dt className="text-sm text-muted-foreground">Link views (lifetime)</dt><dd>{token?.access_count.toLocaleString() ?? 'Not issued'}</dd></div></dl></Card>
      <div className="grid gap-6 lg:grid-cols-2"><Card><h2 className="text-lg font-semibold">Public link &amp; QR</h2>{url ? <div className="mt-4 space-y-4"><canvas ref={canvas} aria-label="QR code for the active public gallery" role="img" className="max-w-full rounded-xl bg-white" /><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={async () => { try { await navigator.clipboard.writeText(url); toast({ title: 'Copied!', description: 'Gallery link copied to clipboard.', variant: 'success' }); } catch { toast({ title: 'Unable to copy', description: 'Select and copy the link below.', variant: 'error' }); } }}>Copy link</Button><a href={url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-border px-5 py-2.5 text-sm">Open gallery</a><Button variant="outline" disabled={!qrReady || busy} onClick={() => { if (!canvas.current) return; const anchor = document.createElement('a'); anchor.href = canvas.current.toDataURL('image/png'); anchor.download = `gallery-${data.gallery.session_code}-qr.png`; anchor.click(); toast({ title: 'Downloaded', description: 'QR code saved as PNG.', variant: 'success' }); }}>Download QR</Button></div><label className="block text-sm">Active public URL<input className={fieldClass} readOnly value={url} onFocus={event => event.currentTarget.select()} /></label></div> : <p className="mt-4 text-sm text-muted-foreground">No active link. Issue or regenerate a link to share this gallery.</p>}</Card>
        <Card><h2 className="text-lg font-semibold">Manage access</h2><div className="mt-4 space-y-4"><label className="block text-sm">Retention days (optional)<input className={fieldClass} type="number" min="1" max="365" placeholder="Use configured retention" value={retention} disabled={busy || !!action} onChange={event => setRetention(event.target.value)} /></label><p className="text-xs text-muted-foreground">Event, tenant and package retention limits are enforced by the server.</p><div className="flex flex-wrap gap-2"><Button disabled={busy || !!action || !data.photos.length || state === 'ACTIVE'} onClick={() => prepare('issue')}>Issue link</Button><Button variant="outline" disabled={busy || !!action || !data.photos.length || !token} onClick={() => prepare('regenerate')}>Regenerate link</Button><Button variant="destructive" disabled={busy || !!action || !token || token.is_revoked} onClick={() => prepare('revoke')}>Revoke link</Button></div>{!data.photos.length && <p className="text-sm text-muted-foreground">A confirmed FINAL photo is required before a link can be issued.</p>}<label className="block text-sm">New expiry (local time)<input type="datetime-local" className={fieldClass} value={expiry} disabled={busy || !!action} onChange={event => setExpiry(event.target.value)} /><span className="text-xs text-muted-foreground">Local time, stored as UTC</span></label><Button variant="outline" disabled={busy || !!action || state !== 'ACTIVE' || !expiry} onClick={() => prepare('expiry')}>Update expiry</Button><p className="text-xs text-muted-foreground">Expired or revoked links must be regenerated, not extended.</p></div></Card></div>
      {action && <section aria-labelledby="gallery-confirm-title" className="rounded-2xl border border-primary bg-surface p-5"><h2 id="gallery-confirm-title" className="font-semibold">Confirm {action === 'expiry' ? 'expiry update' : `${action} link`}</h2><p className="mt-2 text-sm text-muted-foreground">{action === 'regenerate' ? 'All previous gallery links will stop working. Distribute the new QR code after regeneration.' : action === 'revoke' ? 'Visitors using existing links and QR codes will lose access to this gallery.' : action === 'expiry' ? `Set the latest active link expiry to ${timestamp(expiry)}.` : `Allow public access to confirmed FINAL photos ${retention ? `for ${retention} days` : 'within configured retention limits'}.`}</p><div className="mt-4 flex gap-2"><Button disabled={busy} onClick={confirm}>{busy ? 'Saving...' : 'Confirm'}</Button><Button variant="outline" disabled={busy} onClick={() => setAction(null)}>Cancel</Button></div></section>}
      <Card><h2 className="text-lg font-semibold">Confirmed FINAL photos</h2><p className="mt-1 text-sm text-muted-foreground">Private signed previews. Refresh if a preview URL expires.</p>{data.photos.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{data.photos.map(photo => <figure key={photo.id} className="min-w-0">{photo.signed_url ? <SignedPreview url={photo.signed_url} name={photo.file_name} /> : <p className="rounded-xl bg-surface-muted p-6 text-sm">Preview unavailable. Refresh to request a new signed URL.</p>}<figcaption className="mt-2 break-all text-xs text-muted-foreground">{photo.file_name}</figcaption></figure>)}</div> : <p className="mt-4 text-muted-foreground">No confirmed FINAL photos yet.</p>}</Card>
      <Card><h2 className="text-lg font-semibold">Link history</h2><p className="mt-1 text-sm text-muted-foreground">Latest 100 issued links. Tokens are not displayed in history.</p><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Issued</th><th className="p-2">State</th><th className="p-2">Expires</th></tr></thead><tbody>{data.tokens.map(row => <tr key={row.id} className="border-t border-border"><td className="p-2">{timestamp(row.created_at)}</td><td className="p-2">{tokenState(row, now)}</td><td className="p-2">{timestamp(row.expires_at)}</td></tr>)}</tbody></table>{!data.tokens.length && <p className="text-muted-foreground">No links issued.</p>}</div></Card>
    </>}
    <Button variant="outline" disabled={loading || busy} onClick={reload}>Refresh gallery</Button>
  </div>;
}

function SignedPreview({ url, name }: { url: string; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  return failed ? <p className="rounded-xl bg-surface-muted p-6 text-sm">Preview expired or unavailable. Refresh this gallery.</p> : <div className="relative h-64 w-full rounded-xl bg-surface-muted"><Image src={url} alt={`Confirmed final photo: ${name}`} fill unoptimized sizes="(max-width: 640px) 100vw, 320px" referrerPolicy="no-referrer" className="rounded-xl object-contain" onError={() => setFailed(true)} /></div>;
}
