import { UserRole } from '@photobooth/shared';

export function hasDashboardAccess(profile: { tenant_id: string | null; role: string; account_status: string } | null | undefined): boolean {
  return !!profile?.tenant_id && profile.account_status === 'ACTIVE' &&
    [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN, UserRole.OPERATOR].includes(profile.role as UserRole);
}

export function hasSubscriptionBuyerAccess(profile: { tenant_id: string | null; role: string; account_status: string } | null | undefined): boolean {
  return !!profile?.tenant_id && profile.account_status === 'ACTIVE' &&
    [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN, UserRole.USER].includes(profile.role as UserRole);
}

export function safeDashboardReturnPath(value: string | null | undefined) {
  if (!value || /[\\\u0000-\u001f]/.test(value)) return '/dashboard';
  try {
    const target = new URL(value, 'https://local.invalid');
    return target.origin === 'https://local.invalid' && /^\/dashboard(?:\/|$)/.test(target.pathname)
      ? `${target.pathname}${target.search}` : '/dashboard';
  } catch { return '/dashboard'; }
}

export function accountLandingPath(profile: { role: string }, requested: string | null | undefined) {
  const target = safeDashboardReturnPath(requested);
  if (profile.role !== UserRole.USER) return target;
  return /^\/dashboard\/subscription(?:[/?]|$)/.test(target) ? target : '/dashboard/subscription';
}

export function dashboardAccessError(error: { code?: string } | null) {
  if (error && ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(error.code ?? '')) return 'access_schema_unavailable';
  return error ? 'access_check_failed' : 'account_access_unavailable';
}

export function getUserRole(role: string | undefined): UserRole {
  if (!role) return UserRole.USER;
  const normalized = role.toUpperCase() as string;
  if (Object.values(UserRole).includes(normalized as UserRole)) {
    return normalized as UserRole;
  }
  return UserRole.USER;
}

export function canAccessRoute(role: UserRole, route: string): boolean {
  const roleLevel: Record<UserRole, number> = {
    [UserRole.PLATFORM_OWNER]: 4,
    [UserRole.TENANT_ADMIN]: 3,
    [UserRole.OPERATOR]: 2,
    [UserRole.USER]: 1,
  };

  const restrictedRoutes: string[] = [
    '/dashboard/subscription',
    '/dashboard/billing',
    '/dashboard/settings/api',
    '/dashboard/settings/team',
  ];

  const isRestricted = restrictedRoutes.some(
    (r) => route === r || route.startsWith(r + '/'),
  );

  if (!isRestricted) return true;

  return roleLevel[role] >= 3;
}
