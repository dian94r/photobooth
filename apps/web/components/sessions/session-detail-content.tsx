'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Building2,
  PlaySquare,
  Image as ImageIcon,
  Printer,
  RotateCcw,
  Copy,
  QrCode,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  Plus,
  Shield,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog } from '@/components/ui/dialog';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { formatDateTime, formatRelativeTime } from '@/lib/format';
import { reprintSchema } from '@photobooth/validation';
import { useToast } from '@/components/ui/toast';

interface PhotoRow {
  id: string;
  slot_index: number;
  asset_type: 'ORIGINAL' | 'PROCESSED' | 'FINAL' | 'THUMBNAIL';
  storage_path: string;
  file_name: string;
  file_size_bytes: number;
  mime_type: string;
  width: number;
  height: number;
  is_confirmed: boolean;
  created_at: string;
  signed_url: string | null;
}

interface PrintJobRow {
  id: string;
  station_id: string;
  printer_id: string;
  status: string;
  copies: number;
  retries: number;
  error_message: string | null;
  image_url: string;
  created_at: string;
  updated_at: string;
}

interface TokenRow {
  id: string;
  token: string;
  expires_at: string;
  is_revoked: boolean;
  access_count: number;
  last_accessed_at: string | null;
}

interface AuditLogRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  actor_email: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

interface SessionData {
  id: string;
  session_code: string;
  customer_name: string | null;
  customer_email: string | null;
  status: string;
  event_id: string;
  station_id: string;
  template_id: string | null;
  total_photos: number;
  completed_photos: number;
  created_at: string;
  updated_at: string;
}

interface SessionDetailContentProps {
  sessionId: string;
}

function SessionStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}

function PrintJobStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}

function SignedPhoto({ photo }: { photo: PhotoRow }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photo.signed_url]);
  if (!photo.signed_url || failed) return <p className="p-4 text-sm text-foreground-muted">Photo unavailable or access expired. Refresh photo URLs to try again.</p>;
  return <a href={photo.signed_url} target="_blank" rel="noopener noreferrer"><img src={photo.signed_url} alt={`${photo.asset_type.toLowerCase()} photo ${photo.slot_index + 1}`} onError={() => setFailed(true)} className="h-full w-full object-cover" /></a>;
}

function SessionHeader({ session, eventName, stationName }: { session: SessionData; eventName: string | null; stationName: string | null }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">SESSION</span>
          <span className="font-mono text-xs text-foreground-muted">{session.session_code}</span>
        </div>
        <h1 className="text-3xl font-bold text-foreground">
          {session.customer_name || 'Guest Session'}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-foreground-secondary">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            {formatDateTime(session.created_at)}
          </span>
          {eventName && (
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4" />
              {eventName}
            </span>
          )}
          {stationName && (
            <span className="inline-flex items-center gap-1.5">
              <PlaySquare className="h-4 w-4" />
              {stationName}
            </span>
          )}
          <SessionStatusBadge status={session.status} />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Link href="/dashboard/sessions" className="inline-flex items-center rounded-xl border border-border px-4 py-2 text-sm">
            <ChevronDown className="mr-2 h-4 w-4" /> BACK TO SESSIONS
        </Link>
      </div>
    </div>
  );
}

function SessionOverviewTab({ session, photos, printJobs, token }: {
  session: SessionData;
  photos: PhotoRow[];
  printJobs: PrintJobRow[];
  token: TokenRow | null;
}) {
  const finalPhotos = photos.filter((p) => p.asset_type === 'FINAL');
  const galleryPath = token ? `/gallery/${encodeURIComponent(token.token)}` : '';
  const tokenUsable = !!token && !token.is_revoked && new Date(token.expires_at).getTime() > Date.now();
  const { toast } = useToast();

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <ImageIcon className="h-4 w-4 text-primary" />
            <span className="text-xs font-semibold uppercase tracking-wider">Photos</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-foreground">
            {session.completed_photos} / {session.total_photos}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <Printer className="h-4 w-4 text-secondary" />
            <span className="text-xs font-semibold uppercase tracking-wider">Prints</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-foreground">
            {printJobs.filter((pj) => pj.status === 'PRINTED').reduce((sum, pj) => sum + pj.copies, 0)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <RotateCcw className="h-4 w-4 text-warning" />
            <span className="text-xs font-semibold uppercase tracking-wider">Failed Jobs</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-foreground">
            {printJobs.filter((pj) => pj.status === 'FAILED').length}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-foreground-muted">
            <Shield className="h-4 w-4 text-info" />
            <span className="text-xs font-semibold uppercase tracking-wider">Gallery</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-foreground">
            {token ? (token.access_count > 0 ? 'Opened' : 'Issued') : 'Not issued'}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="p-5 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Photos</h3>
            <p className="text-xs text-foreground-muted">Open a photo to download</p>
          </div>
          <div className="p-5">
            {finalPhotos.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
                <ImageIcon className="h-10 w-10 text-foreground-muted" />
                <p className="font-semibold text-foreground">No photos yet</p>
                <p className="text-sm text-foreground-secondary">Photos will appear here after capture and confirmation.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {finalPhotos.map((photo) => (
                  <div key={photo.id} className="aspect-square rounded-xl border border-border bg-surface-muted overflow-hidden">
                    <SignedPhoto photo={photo} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <div className="p-5 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Print Jobs</h3>
          </div>
          <div className="p-5">
            {printJobs.length === 0 ? (
              <p className="text-sm text-foreground-muted">No print jobs for this session.</p>
            ) : (
              <div className="space-y-2">
                {printJobs.map((job) => (
                  <div key={job.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-surface-muted/30 px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {job.copies} {job.copies === 1 ? 'copy' : 'copies'} · {job.printer_id}
                      </div>
                      <div className="text-xs text-foreground-muted">
                        {formatRelativeTime(job.updated_at || job.created_at)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <PrintJobStatusBadge status={job.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <div className="p-5 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Gallery Access</h3>
          <Link href={`/dashboard/galleries/${encodeURIComponent(session.id)}`} className="text-sm font-medium text-primary hover:underline">Manage Gallery / QR</Link>
        </div>
        <div className="p-5">
          {token ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <QrCode className="h-10 w-10 text-foreground-muted" />
                  <div>
                    <p className="font-medium text-foreground">Gallery Token</p>
                    <p className="text-sm text-foreground-secondary">
                      {token.is_revoked ? 'Revoked' : token.access_count > 0 ? `Opened ${token.access_count}x` : 'Issued, not opened'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" disabled={!tokenUsable} onClick={async () => { try { await navigator.clipboard.writeText(new URL(galleryPath, window.location.origin).href); toast({ title: 'Copied!', description: 'Gallery link copied to clipboard.', variant: 'success' }); } catch { toast({ title: 'Unable to copy', description: 'Select and copy the link below.', variant: 'error' }); } }}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    Copy Link
                  </Button>
                  {tokenUsable && <a href={galleryPath} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"><ExternalLink className="h-3.5 w-3.5" />Open</a>}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted p-4 font-mono text-xs text-foreground-secondary break-all">
                {galleryPath}
              </div>
              {!tokenUsable && <p className="text-sm text-warning">This gallery link is expired or revoked and cannot be shared.</p>}
              {token.expires_at && (
                <p className="text-xs text-foreground-muted">
                  Expires: {formatDateTime(token.expires_at)}
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">No gallery token issued</p>
                <p className="text-sm text-foreground-secondary">Issue a secure gallery link from Manage Gallery after a FINAL photo is confirmed.</p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function SessionPhotosTab({ photos }: { photos: PhotoRow[] }) {
  const photosBySlot = useMemo(() => {
    const map = new Map<number, PhotoRow[]>();
    for (const photo of photos) {
      if (!map.has(photo.slot_index)) map.set(photo.slot_index, []);
      map.get(photo.slot_index)!.push(photo);
    }
    return map;
  }, [photos]);

  const slots = Array.from(photosBySlot.keys()).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">All Photos by Slot</h3>
      </div>
      {slots.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-4 py-12 text-center">
          <ImageIcon className="h-10 w-10 text-foreground-muted" />
          <p className="font-semibold text-foreground">No photos captured</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {slots.map((slot) => {
            const slotPhotos = photosBySlot.get(slot)!;
            return (
              <Card key={slot}>
                <div className="p-5 border-b border-border">
                  <h4 className="font-semibold text-foreground">Slot {slot + 1}</h4>
                </div>
                <div className="p-5">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {slotPhotos.map((photo) => (
                      <div key={photo.id} className="space-y-2">
                        <div className="aspect-square rounded-xl border border-border bg-surface-muted overflow-hidden">
                          <SignedPhoto photo={photo} />
                        </div>
                        <div className="text-xs text-foreground-secondary">
                          <span className="font-medium capitalize">{photo.asset_type.toLowerCase()}</span>
                          <span className="mx-2">·</span>
                          {photo.width}×{photo.height}
                          <span className="mx-2">·</span>
                          {(photo.file_size_bytes / 1024).toFixed(0)} KB
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SessionPrintTab({ printJobs, onReprint, canReprint }: { printJobs: PrintJobRow[]; onReprint: () => void; canReprint: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">Print Queue</h3>
        <Button disabled={!canReprint} onClick={onReprint}>
          <Plus className="mr-2 h-4 w-4" />
          Reprint
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/40">
              <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                <th className="px-5 py-3 font-semibold">ID</th>
                <th className="px-5 py-3 font-semibold">Printer</th>
                <th className="px-5 py-3 font-semibold">Copies</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Retries</th>
                <th className="px-5 py-3 font-semibold">Error</th>
                <th className="px-5 py-3 font-semibold">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {printJobs.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-sm text-foreground-muted">No print jobs.</td></tr>
              ) : (
                printJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-3 font-mono text-xs text-foreground">{job.id.slice(0, 8)}…</td>
                    <td className="px-5 py-3 text-foreground-secondary">{job.printer_id}</td>
                    <td className="px-5 py-3 text-foreground">{job.copies}</td>
                    <td className="px-5 py-3"><PrintJobStatusBadge status={job.status} /></td>
                    <td className="px-5 py-3 text-foreground">{job.retries}</td>
                    <td className="px-5 py-3 text-xs text-foreground-secondary max-w-xs truncate">{job.error_message || '—'}</td>
                    <td className="px-5 py-3 text-xs text-foreground-muted">{formatRelativeTime(job.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function SessionAuditTab({ auditLogs }: { auditLogs: AuditLogRow[] }) {
  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-foreground">Audit Trail</h3>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/40">
              <tr className="text-xs uppercase tracking-wider text-foreground-muted">
                <th className="px-5 py-3 font-semibold">Action</th>
                <th className="px-5 py-3 font-semibold">Actor</th>
                <th className="px-5 py-3 font-semibold">Details</th>
                <th className="px-5 py-3 font-semibold">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {auditLogs.length === 0 ? (
                <tr><td colSpan={4} className="py-10 text-center text-sm text-foreground-muted">No audit logs.</td></tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-muted/30">
                    <td className="px-5 py-3 font-mono text-xs text-foreground">{log.action}</td>
                    <td className="px-5 py-3 text-foreground-secondary">{log.actor_email || 'System'}</td>
                    <td className="px-5 py-3 text-xs text-foreground-secondary max-w-md">
                      <pre className="whitespace-pre-wrap break-words">{JSON.stringify(log.payload, null, 2)}</pre>
                    </td>
                    <td className="px-5 py-3 text-xs text-foreground-muted">{formatRelativeTime(log.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function SessionDetailContent({ sessionId }: SessionDetailContentProps) {
  const [session, setSession] = useState<SessionData | null>(null);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [printJobs, setPrintJobs] = useState<PrintJobRow[]>([]);
  const [token, setToken] = useState<TokenRow | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [eventName, setEventName] = useState<string | null>(null);
  const [stationName, setStationName] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [refreshKey, setRefreshKey] = useState(0);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [reprintOpen, setReprintOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useNavigationData({ loading: state === 'loading', error, hasData: session?.id === sessionId });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setState('loading');
      setError(null);
      try {
        const sessionRes = await fetch(`/api/sessions/${sessionId}`, { signal: controller.signal, cache: 'no-store' });

        const sessionResult = await sessionRes.json();
        if (!sessionRes.ok) throw new Error(sessionResult.error || 'Failed to load session');

        if (controller.signal.aborted) return;
        let nextEventName: string | null = null;
        let nextStationName: string | null = null;

        // Fetch event name
        if (sessionResult.session?.event_id) {
          const eventRes = await fetch(`/api/events/${sessionResult.session.event_id}`, { signal: controller.signal, cache: 'no-store' });
          const eventData = await eventRes.json();
          if (controller.signal.aborted) return;
          if (eventData.event) nextEventName = eventData.event.name;
        }

        // Fetch station name
        if (sessionResult.session?.station_id) {
          const stationRes = await fetch(`/api/stations`, { signal: controller.signal, cache: 'no-store' });
          const stationData = await stationRes.json();
          if (controller.signal.aborted) return;
          const station = stationData.stations?.find((s: { id: string; name: string }) => s.id === sessionResult.session.station_id);
          if (station) nextStationName = station.name;
        }

        if (controller.signal.aborted) return;
        setSession(sessionResult.session);
        setPhotos(sessionResult.photos ?? []);
        setPrintJobs(sessionResult.printJobs ?? []);
        setToken(sessionResult.token);
        setAuditLogs(sessionResult.auditLogs ?? []);
        setEventName(nextEventName);
        setStationName(nextStationName);
        setState('loaded');
      } catch (e) {
        if (!controller.signal.aborted) { setError(e instanceof Error ? e.message : 'Failed to load session'); setState('error'); }
      }
    }
    load();
    return () => controller.abort();
  }, [sessionId, refreshKey]);

  if (state === 'loading' && session?.id !== sessionId) {
    return <DashboardSkeleton variant="detail" />;
  }
  if (state === 'error' || !session) {
    return (
      <Card className="flex flex-col items-center gap-4 py-12 text-center border-error/20 bg-error/5">
        <AlertCircle className="h-10 w-10 text-error" />
        <h2 className="text-xl font-bold text-foreground">Unable to load session</h2>
        <p className="text-sm text-foreground-secondary">{error}</p>
        <Button variant="secondary" onClick={() => setRefreshKey(key => key + 1)}>
          <RefreshCw className="mr-2 h-4 w-4" /> TRY AGAIN
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <SessionHeader session={session} eventName={eventName} stationName={stationName} />
      <div className="flex flex-wrap items-center gap-3"><Button variant="secondary" onClick={() => setRefreshKey((key) => key + 1)}>Refresh Status / Photo URLs</Button><p className="text-xs text-foreground-muted">Cloud requests are recorded but automatic Local Agent dispatch is not connected. Retry and cancellation require Local Agent acknowledgement and are unavailable remotely.</p></div>
      {actionMessage && <p role="status" className="text-sm text-foreground-secondary">{actionMessage}</p>}

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="photos">Photos</TabsTrigger>
          <TabsTrigger value="prints">Prints</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <SessionOverviewTab session={session} photos={photos} printJobs={printJobs} token={token} />
        </TabsContent>
        <TabsContent value="photos" className="mt-6">
          <SessionPhotosTab photos={photos} />
        </TabsContent>
        <TabsContent value="prints" className="mt-6">
          <SessionPrintTab printJobs={printJobs} onReprint={() => setReprintOpen(true)} canReprint={photos.some((photo) => photo.asset_type === 'FINAL' && photo.is_confirmed)} />
        </TabsContent>
        <TabsContent value="audit" className="mt-6">
          <SessionAuditTab auditLogs={auditLogs} />
        </TabsContent>
      </Tabs>
      {reprintOpen && <ReprintDialog session={session} photos={photos.filter((photo) => photo.asset_type === 'FINAL' && photo.is_confirmed)} onClose={() => setReprintOpen(false)} onCreated={(message) => { setActionMessage(message); setReprintOpen(false); setRefreshKey((key) => key + 1); }} />}
    </div>
  );
}

function ReprintDialog({ session, photos, onClose, onCreated }: { session: SessionData; photos: PhotoRow[]; onClose: () => void; onCreated: (message: string) => void }) {
  const [stations, setStations] = useState<Array<{ id: string; name: string; printer_id: string | null }>>([]);
  const [printers, setPrinters] = useState<Array<{ id: string; name: string }>>([]);
  const [photoId, setPhotoId] = useState(photos[0]?.id || '');
  const [stationId, setStationId] = useState(session.station_id || '');
  const [printerId, setPrinterId] = useState('');
  const [copies, setCopies] = useState(1);
  const [reason, setReason] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const [stationsRes, printersRes] = await Promise.all([fetch('/api/stations', { signal: controller.signal, cache: 'no-store' }), fetch('/api/devices?type=PRINTER', { signal: controller.signal, cache: 'no-store' })]);
        const stationData = await stationsRes.json();
        const printerData = await printersRes.json();
        if (!stationsRes.ok || !printersRes.ok) throw new Error(stationData.error || printerData.error || 'Unable to load print destinations.');
        if (controller.signal.aborted) return;
        setStations(stationData.stations ?? []);
        setPrinters(printerData.devices ?? []);
        setPrinterId((stationData.stations ?? []).find((station: { id: string }) => station.id === session.station_id)?.printer_id || '');
      } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load print destinations.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [session.station_id]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || loading) return;
    if (!photoId || !stationId || !printerId || !Number.isInteger(copies) || copies < 1 || copies > 5 || reason.trim().length < 3 || reason.trim().length > 200) { setError('Select a final photo, station and printer; enter 1-5 copies and a reason (3-200 characters).'); return; }
    setBusy(true);
    setError(null);
    try {
      const payload = reprintSchema.omit({ session_id: true }).parse({ photo_id: photoId, station_id: stationId, printer_id: printerId, copies, reason: reason.trim(), idempotency_key: key });
      const response = await fetch(`/api/sessions/${session.id}/reprint`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to queue reprint.');
       onCreated(result.message || 'Reprint request recorded. Physical dispatch has not been acknowledged.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to queue reprint.'); }
    finally { setBusy(false); }
  }
   return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }} title="Reprint Final Photo" description="Record an audited cloud request. Automatic Local Agent dispatch is not connected; this does not start or confirm physical printing."><form onSubmit={submit} className="space-y-4">
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    {loading && <p role="status" className="text-sm text-foreground-muted">Loading print destinations...</p>}
    <fieldset disabled={busy || loading} className="space-y-4" onChange={() => setKey(crypto.randomUUID())}>
      <div><Label htmlFor="reprint-photo">Final Photo</Label><select id="reprint-photo" value={photoId} onChange={(e) => setPhotoId(e.target.value)} className="w-full rounded-xl border border-border bg-input p-2" required>{photos.map((photo) => <option key={photo.id} value={photo.id}>{photo.file_name || `Final photo ${photo.slot_index + 1}`}</option>)}</select></div>
      <div><Label htmlFor="reprint-station">Station</Label><select id="reprint-station" value={stationId} onChange={(e) => { setStationId(e.target.value); setPrinterId(stations.find((station) => station.id === e.target.value)?.printer_id || ''); }} className="w-full rounded-xl border border-border bg-input p-2" required><option value="">Select station</option>{stations.map((station) => <option key={station.id} value={station.id}>{station.name}</option>)}</select></div>
      <div><Label htmlFor="reprint-printer">Printer</Label><select id="reprint-printer" value={printerId} onChange={(e) => setPrinterId(e.target.value)} className="w-full rounded-xl border border-border bg-input p-2" required><option value="">Select printer</option>{printers.map((printer) => <option key={printer.id} value={printer.id}>{printer.name}</option>)}</select></div>
      <div><Label htmlFor="reprint-copies">Copies (1-5)</Label><Input id="reprint-copies" type="number" min={1} max={5} value={copies} onChange={(e) => setCopies(Number(e.target.value))} required /></div>
      <div><Label htmlFor="reprint-reason">Reason</Label><Input id="reprint-reason" minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} required /></div>
    </fieldset>
    <div className="flex justify-end gap-3"><Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || loading || !stations.length || !printers.length}>{busy ? 'Queuing...' : 'Queue Reprint'}</Button></div>
  </form></Dialog>;
}
