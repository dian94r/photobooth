'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { UserRole } from '@photobooth/shared';
import { getNavSectionsForRole } from '@/lib/navigation';
import { ChevronLeft, Menu } from 'lucide-react';
import { UserAvatar } from '@/components/layout/user-avatar';
import { NavigationLink } from './navigation-feedback';

interface SidebarProps {
  userRole: UserRole;
  userName?: string;
  userEmail?: string;
  userAvatar?: string;
  tenantName?: string;
}

export function Sidebar({ userRole, userName, userEmail, userAvatar, tenantName }: SidebarProps) {
  const pathname = usePathname();
  const sections = getNavSectionsForRole(userRole);

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface-elevated lg:flex">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary text-white font-bold">
          PB
        </div>
        <span className="font-bold text-foreground">PhotoBoothPro</span>
      </div>

      {tenantName && (
        <div className="shrink-0 px-6 py-3 border-b border-border/60">
          <p className="break-words text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
            {tenantName}
          </p>
        </div>
      )}

      <nav aria-label="Navigasi utama" className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-5">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
              {section.label}
            </p>
            <ul className="mt-2 space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                 const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
                return (
                  <li key={item.href}>
                    <NavigationLink
                       href={item.href}
                        aria-current={isActive ? 'page' : undefined}
                        pendingClassName="bg-primary/5 text-primary ring-1 ring-inset ring-primary/20"
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-primary/10 text-primary'
                          : 'text-foreground-secondary hover:bg-surface-muted hover:text-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.title}
                    </NavigationLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-border p-3">
        <UserAvatar
          name={userName}
          email={userEmail}
          avatar={userAvatar}
          role={userRole}
          compact
        />
      </div>
    </aside>
  );
}

interface MobileHeaderProps {
  onMenuClick: () => void;
  userRole: UserRole;
  open?: boolean;
}

export function MobileHeader({ onMenuClick, open = false }: MobileHeaderProps) {
  return (
    <header className="lg:hidden flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
      <button
        onClick={onMenuClick}
        type="button"
        className="rounded-xl p-2 text-foreground hover:bg-surface-muted"
        aria-label="Buka navigasi"
        aria-controls="dashboard-mobile-navigation"
        aria-expanded={open}
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary font-bold text-white">
          PB
        </div>
        <span className="font-bold text-foreground">PhotoBoothPro</span>
      </div>
      <div className="w-16" />
    </header>
  );
}

interface MobileSidebarProps {
  open: boolean;
  onClose: () => void;
  userRole: UserRole;
  userName?: string;
  userEmail?: string;
  userAvatar?: string;
  tenantName?: string;
}

export function MobileSidebar({
  open,
  onClose,
  userRole,
  userName,
  userEmail,
  userAvatar,
  tenantName,
}: MobileSidebarProps) {
  const pathname = usePathname();
  const sections = getNavSectionsForRole(userRole);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    if (desktop.matches) { onClose(); return; }
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const drawer = drawerRef.current;
    drawer?.querySelector<HTMLButtonElement>('button')?.focus();
    const onResize = () => { if (desktop.matches) onClose(); };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab' || !drawer) return;
      const controls = [...drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')].filter(element => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    desktop.addEventListener('change', onResize);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener('change', onResize);
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected && previousFocus.getClientRects().length) previousFocus.focus();
    };
  }, [open, onClose]);

  return (
    <div
      ref={drawerRef}
      id="dashboard-mobile-navigation"
      role="dialog"
      aria-modal={open ? true : undefined}
      aria-label="Navigasi utama"
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[calc(100vw-3rem)] flex-col transform border-r border-border bg-surface-elevated shadow-xl transition-transform duration-200 ease-in-out motion-reduce:transition-none lg:hidden',
         open ? 'translate-x-0' : '-translate-x-full invisible',
      )}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary font-bold text-white">
            PB
          </div>
          <span className="font-bold text-foreground">PhotoBoothPro</span>
        </div>
        <button
          onClick={onClose}
          type="button"
          className="rounded-xl p-2 text-foreground hover:bg-surface-muted"
          aria-label="Tutup navigasi"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      </div>

      {tenantName && (
        <div className="shrink-0 px-4 py-3 border-b border-border/60">
          <p className="break-words text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
            {tenantName}
          </p>
        </div>
      )}

      <nav aria-label="Menu utama" className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-5">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
              {section.label}
            </p>
            <ul className="mt-2 space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                 const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
                return (
                  <li key={item.href}>
                      <NavigationLink
                       href={item.href}
                       onClick={onClose}
                        aria-current={isActive ? 'page' : undefined}
                        pendingClassName="bg-primary/5 text-primary ring-1 ring-inset ring-primary/20"
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-primary/10 text-primary'
                          : 'text-foreground-secondary hover:bg-surface-muted hover:text-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.title}
                      </NavigationLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-border p-3">
        <UserAvatar
          name={userName}
          email={userEmail}
          avatar={userAvatar}
          role={userRole}
          compact
        />
      </div>
    </div>
  );
}
