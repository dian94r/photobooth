import { UserRole } from '@photobooth/shared';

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
