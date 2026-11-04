'use client';

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, useTransition, type ComponentProps, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { hasBlockingData, shouldStartNavigation, useNavigationStore } from '@/stores/useNavigationStore';

type Actions = { navigate: (href: string) => void; retry: (action: () => void) => void };
const NavigationActions = createContext<Actions | null>(null);

export function useNavigationData({ loading, error, hasData = false }: { loading: boolean; error?: unknown; hasData?: boolean }) {
  const pathname = usePathname() ?? '';
  const id = useId();
  const setTask = useNavigationStore(state => state.setTask);
  const removeTask = useNavigationStore(state => state.removeTask);
  const failed = !!error;
  useEffect(() => {
    setTask(id, { pathname, loading, error: failed, hasData });
  }, [id, pathname, loading, failed, hasData, setTask]);
  useEffect(() => () => removeTask(id), [id, removeTask]);
}

export function NavigationFeedbackProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const [isPending, startTransition] = useTransition();
  const [navigationError, setNavigationError] = useState<string | null>(null);
  const currentPath = useRef(pathname);
  currentPath.current = pathname;
  const intent = useRef<{ generation: number; path: string; source: 'push' | 'pop' } | null>(null);
  // Stable actions keep page loading effects independent of progress updates.
  const actions = useMemo<Actions>(() => {
    function run(action: () => void, target: string) {
      setNavigationError(null);
      const generation = useNavigationStore.getState().begin(target);
      intent.current = { generation, path: new URL(target, window.location.origin).pathname, source: 'push' };
      try { startTransition(action); }
      catch {
        useNavigationStore.getState().finish(generation, 'error');
        setNavigationError(target);
        intent.current = null;
      }
    }
    return {
      navigate(href) {
        const state = useNavigationStore.getState();
        if (state.routePending && state.target === href) return;
        run(() => router.push(href), href);
      },
      retry(action) { run(action, window.location.pathname + window.location.search); },
    };
  }, [router]);

  useEffect(() => {
    const pending = intent.current;
    if (!pending || isPending) return;
    if (pending.source === 'pop' && pending.path !== pathname) return;
    const state = useNavigationStore.getState();
    if (state.routePending) state.finish(pending.generation, pending.path === pathname ? 'success' : 'cancelled');
    intent.current = null;
  }, [isPending, pathname]);

  useEffect(() => {
    function onPopState() {
      setNavigationError(null);
      if (window.location.pathname === currentPath.current) return;
      const generation = useNavigationStore.getState().begin(window.location.pathname + window.location.search);
      intent.current = { generation, path: window.location.pathname, source: 'pop' };
    }
    function onPageHide() {
      const state = useNavigationStore.getState();
      if (state.routePending) state.finish(state.generation, 'cancelled');
    }
    window.addEventListener('popstate', onPopState);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pagehide', onPageHide);
      useNavigationStore.getState().reset();
    };
  }, []);

  return <NavigationActions.Provider value={actions}><NavigationProgress />
    {navigationError && <div role="alert" className="fixed right-4 top-4 z-[70] flex max-w-sm items-center gap-3 rounded-xl border border-error/30 bg-surface p-4 text-sm shadow-lg"><span>Navigasi belum berhasil.</span><button type="button" className="shrink-0 font-semibold text-primary" onClick={() => actions.navigate(navigationError)}>Coba lagi</button><button type="button" aria-label="Tutup pesan navigasi" onClick={() => setNavigationError(null)}>Tutup</button></div>}
    {children}</NavigationActions.Provider>;
}

function NavigationProgress() {
  const pathname = usePathname() ?? '';
  const routePending = useNavigationStore(state => state.routePending);
  const dataLoading = useNavigationStore(state => hasBlockingData(state.tasks, pathname));
  const busy = routePending || dataLoading;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!busy) { if (reduced) setVisible(false); return; }
    let second = 0;
    // Frame-gated display avoids a flash for work finished before the next paint.
    // No timer drives progress or delays navigation/data fetching.
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => { if (busyRef.current) setVisible(true); });
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [busy, reduced]);
  return <>
    <span role="status" aria-live="polite" className="sr-only">{busy ? routePending ? 'Membuka halaman...' : 'Memuat data halaman...' : ''}</span>
    {visible && <div role="progressbar" aria-label={routePending ? 'Navigasi halaman' : 'Memuat data halaman'} aria-valuetext={busy ? 'Sedang diproses' : 'Selesai'} className="navigation-progress" data-pending={busy}
      onAnimationEnd={event => { if (event.animationName === 'navigation-complete' && !busyRef.current) setVisible(false); }}>
      <div className="navigation-progress-track" />
    </div>}
  </>;
}

export function NavigationLink({ children, className, pendingClassName, onClick, ...props }: ComponentProps<typeof Link> & { pendingClassName?: string }) {
  const actions = useContext(NavigationActions);
  const target = useNavigationStore(state => state.target);
  const routePending = useNavigationStore(state => state.routePending);
  const href = typeof props.href === 'string' ? props.href : null;
  const pending = !!href && routePending && target?.split('?')[0] === href.split('?')[0];
  return <Link {...props} className={cn(className, pending && pendingClassName)} aria-busy={pending || undefined}
    onClick={event => {
      onClick?.(event);
      if (!actions || !href || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target && props.target !== '_self' || props.download) return;
      const destination = new URL(href, window.location.href);
      if (destination.origin !== window.location.origin || !/^\/dashboard(?:\/|$)/.test(destination.pathname) || destination.hash) return;
      event.preventDefault();
      const normalized = destination.pathname + destination.search;
      const state = useNavigationStore.getState();
      if (shouldStartNavigation(window.location.pathname + window.location.search, normalized, state.routePending ? state.target : null)) actions.navigate(normalized);
    }}>
    {children}{pending && <><Loader2 className="ml-auto h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" /><span className="sr-only">Memuat...</span></>}
  </Link>;
}

export function DashboardContentTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  const loading = useNavigationStore(state => hasBlockingData(state.tasks, pathname));
  return <div className={cn(!loading && 'dashboard-content-enter')} aria-busy={loading || undefined}>{children}</div>;
}

export function useNavigationError(error: unknown) {
  const pathname = usePathname() ?? '';
  useNavigationData({ loading: false, error });
  useEffect(() => {
    if (!error) return;
    const state = useNavigationStore.getState();
    state.finish(state.generation, 'error');
  }, [error, pathname]);
  return useContext(NavigationActions)?.retry ?? ((action: () => void) => action());
}
