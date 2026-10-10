import { UserRole } from '@photobooth/shared';
import { cn } from '@/lib/utils';
import { LogoutButton } from '@/components/LogoutButton';

interface UserAvatarProps {
  name?: string;
  email?: string;
  avatar?: string;
  role: UserRole;
}

const roleLabel: Record<UserRole, string> = {
  [UserRole.PLATFORM_OWNER]: 'Owner',
  [UserRole.TENANT_ADMIN]: 'Admin',
  [UserRole.OPERATOR]: 'Operator',
  [UserRole.USER]: 'User',
};

export function UserAvatar({ name, email, avatar, role }: UserAvatarProps) {
  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : email?.charAt(0).toUpperCase() || '?';

  return (
    <div className="flex items-center gap-3 rounded-xl bg-surface p-2">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-r from-primary to-secondary text-sm font-bold text-white">
        {avatar ? (
          <img src={avatar} alt={name || 'User'} className="h-full w-full rounded-xl object-cover" />
        ) : (
          initials
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-foreground">{name || email || 'User'}</div>
        <div className="flex items-center gap-1 text-xs text-foreground-secondary">
          <span>{email}</span>
          <span className="text-foreground-muted">·</span>
          <span className="text-primary">{roleLabel[role]}</span>
        </div>
      </div>
      <LogoutButton />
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
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <header className="mb-8 flex items-center justify-between">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">
          {getGreeting()}, {userName || 'Operator'}
        </h1>
        <div className="flex items-center gap-2 text-sm text-foreground-secondary">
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

      <div className="flex items-center gap-4">
        <UserAvatar
          name={userName}
          email={userEmail}
          avatar={userAvatar}
          role={userRole}
        />
      </div>
    </header>
  );
}
