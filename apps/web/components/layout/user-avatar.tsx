'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Keyboard } from 'lucide-react';
import { UserRole } from '@photobooth/shared';
import { cn } from '@/lib/utils';
import { LogoutButton } from '@/components/LogoutButton';
import { useKeyboardShortcuts, ShortcutsHelp, ShortcutsTrigger } from '@/components/ui/keyboard-shortcuts';
import { useRouter } from 'next/navigation';

interface UserAvatarProps {
  name?: string;
  email?: string;
  avatar?: string;
  role: UserRole;
  compact?: boolean;
}

const roleLabel: Record<UserRole, string> = {
  [UserRole.PLATFORM_OWNER]: 'Owner',
  [UserRole.TENANT_ADMIN]: 'Admin',
  [UserRole.OPERATOR]: 'Operator',
  [UserRole.USER]: 'User',
};

export function UserAvatar({ name, email, avatar, role, compact = false }: UserAvatarProps) {
  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : email?.charAt(0).toUpperCase() || '?';

  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-xl bg-surface p-2', compact && 'flex-wrap')}>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary text-sm font-bold text-white">
        {avatar ? (
          <img src={avatar} alt={name || 'User'} className="h-full w-full rounded-xl object-cover" />
        ) : (
          initials
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground" title={name || email}>{name || email || 'User'}</div>
        <div className="flex items-center gap-1 text-xs text-foreground-secondary">
          <span className="truncate" title={email}>{email}</span>
          <span className="text-foreground-muted">·</span>
          <span className="shrink-0 text-primary">{roleLabel[role]}</span>
        </div>
      </div>
      <div className={compact ? 'w-full' : 'shrink-0'}><LogoutButton /></div>
    </div>
  );
}

interface DashboardHeaderProps {
  userName?: string;
  userEmail?: string;
  userAvatar?: string;
  userRole: UserRole;
  tenantName?: string;
  activeEventName?: string | null;
  activeEventStatus: 'ACTIVE' | 'NO_EVENT';
}

export function DashboardHeader({
  userName,
  userEmail,
  userAvatar,
  userRole,
  tenantName,
  activeEventName,
  activeEventStatus,
}: DashboardHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const shortcuts = [
    { keys: ['g', 'e'], description: 'Go to Events', action: () => router.push('/dashboard/events'), global: true },
    { keys: ['g', 's'], description: 'Go to Sessions', action: () => router.push('/dashboard/sessions'), global: true },
    { keys: ['g', 'p'], description: 'Go to Packages', action: () => router.push('/dashboard/packages'), global: true },
    { keys: ['g', 'o'], description: 'Go to Orders', action: () => router.push('/dashboard/orders'), global: true },
    { keys: ['g', 'c'], description: 'Go to Customers', action: () => router.push('/dashboard/customers'), global: true },
    { keys: ['g', 'a'], description: 'Go to Analytics', action: () => router.push('/dashboard/analytics'), global: true },
    { keys: ['g', 'g'], description: 'Go to Galleries', action: () => router.push('/dashboard/galleries'), global: true },
    { keys: ['/'], description: 'Focus search', action: () => { const input = document.querySelector('input[type="search"], input[placeholder*="search" i], input[placeholder*="Cari" i]') as HTMLInputElement; input?.focus(); }, global: true },
    { keys: ['?'], description: 'Show shortcuts help', action: () => setShowShortcuts(true), global: true },
  ];

  useKeyboardShortcuts(shortcuts);

  useEffect(() => {
    if (userRole === UserRole.USER) return;
    let controller: AbortController | null = null;
    function refresh() {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      void fetch('/api/notifications?page_size=1', { cache: 'no-store', signal })
        .then(async response => {
          if (!response.ok) throw new Error('Notifications unavailable');
          const result = await response.json();
          if (!Number.isSafeInteger(result.unread_count) || result.unread_count < 0) throw new Error('Invalid notification count');
          if (!signal.aborted) setUnreadCount(result.unread_count);
        })
        .catch(() => { if (!signal.aborted) setUnreadCount(null); });
    }
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('notifications-updated', refresh);
    return () => {
      controller?.abort();
      window.removeEventListener('focus', refresh);
      window.removeEventListener('notifications-updated', refresh);
    };
  }, [pathname, userRole]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 max-w-full space-y-1">
        <h1 className="break-words text-2xl font-bold text-foreground">
          {getGreeting()}, {userName || 'Operator'}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-foreground-secondary">
          <span>{tenantName || 'No tenant'}</span>
          {activeEventName && (
            <>
              <span className="text-foreground-muted">•</span>
              <span className="font-medium text-foreground">{activeEventName}</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                  activeEventStatus === 'ACTIVE'
                    ? 'bg-success/10 text-success'
                    : 'bg-error/10 text-error',
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Event {activeEventStatus === 'ACTIVE' ? 'Active' : 'No Active Event'}
              </span>
            </>
          )}
          {!activeEventName && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium bg-error/10 text-error"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              NO ACTIVE EVENT
            </span>
          )}
        </div>
      </div>

      <div className="flex w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto">
        {userRole !== UserRole.USER && (
          <Link href="/dashboard/notifications" aria-label={unreadCount === null ? 'Notifications, unread count unavailable' : `Notifications, ${unreadCount} unread`} className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border hover:bg-surface-muted">
            <Bell className="h-5 w-5" />
            {unreadCount !== null && unreadCount > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
          </Link>
        )}
        <ShortcutsTrigger shortcuts={shortcuts} onToggle={() => setShowShortcuts(true)} />
        <UserAvatar
          name={userName}
          email={userEmail}
          avatar={userAvatar}
          role={userRole}
        />
      </div>

      <ShortcutsHelp shortcuts={shortcuts} showHelp={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </header>
  );
}
