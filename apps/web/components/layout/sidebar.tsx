import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { UserRole } from '@photobooth/shared';
import { getNavSectionsForRole, type NavSection } from '@/lib/navigation';
import { ChevronLeft, Menu } from 'lucide-react';
import { UserAvatar } from '@/components/layout/user-avatar';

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
    <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface-elevated overflow-y-auto lg:flex">
      <div className="flex h-16 items-center gap-3 border-b border-border px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary text-white font-bold">
          PB
        </div>
        <span className="font-bold text-foreground">PhotoBoothPro</span>
      </div>

      {tenantName && (
        <div className="px-6 py-3 border-b border-border/60">
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
            {tenantName}
          </p>
        </div>
      )}

      <nav className="flex-1 space-y-6 py-6">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="px-6 text-xs font-semibold uppercase tracking-wider text-foreground-muted/60">
              {section.label}
            </p>
            <ul className="mt-2 space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                 const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
                return (
                  <li key={item.href}>
                    <Link
                       href={item.href}
                       aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-primary/10 text-primary'
                          : 'text-foreground-secondary hover:bg-surface-muted hover:text-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-4">
        <UserAvatar
          name={userName}
          email={userEmail}
          avatar={userAvatar}
          role={userRole}
        />
      </div>
    </aside>
  );
}

interface MobileHeaderProps {
  onMenuClick: () => void;
  userRole: UserRole;
}

export function MobileHeader({ onMenuClick, userRole }: MobileHeaderProps) {
  return (
    <header className="lg:hidden flex h-16 items-center justify-between border-b border-border bg-surface px-4">
      <button
        onClick={onMenuClick}
        className="rounded-xl p-2 text-foreground hover:bg-surface-muted"
        aria-label="Toggle navigation"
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

  return (
    <div
      className={cn(
        'fixed inset-y-0 left-0 z-50 w-64 transform border-r border-border bg-surface-elevated shadow-xl transition-transform duration-200 ease-in-out lg:hidden',
         open ? 'translate-x-0' : '-translate-x-full invisible',
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary font-bold text-white">
            PB
          </div>
          <span className="font-bold text-foreground">PhotoBoothPro</span>
        </div>
        <button
          onClick={onClose}
          className="rounded-xl p-2 text-foreground hover:bg-surface-muted"
          aria-label="Close navigation"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      </div>

      {tenantName && (
        <div className="px-4 py-3 border-b border-border/60">
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground-muted">
            {tenantName}
          </p>
        </div>
      )}

      <nav className="flex-1 space-y-6 overflow-y-auto py-6">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="px-6 text-xs font-semibold uppercase tracking-wider text-foreground-muted/60">
              {section.label}
            </p>
            <ul className="mt-2 space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                 const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
                return (
                  <li key={item.href}>
                    <Link
                       href={item.href}
                       onClick={onClose}
                       aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-primary/10 text-primary'
                          : 'text-foreground-secondary hover:bg-surface-muted hover:text-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-4">
        <UserAvatar
          name={userName}
          email={userEmail}
          avatar={userAvatar}
          role={userRole}
        />
      </div>
    </div>
  );
}
