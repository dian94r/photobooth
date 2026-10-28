import { UserRole } from '@photobooth/shared';
import {
  LayoutDashboard,
  Calendar,
  PlaySquare,
  ShoppingCart,
  Building,
  Camera,
  Printer,
  ClipboardList,
  Palette,
  Frame,
  Image,
  QrCode,
  BarChart3,
  Users,
  Settings,
  HardDrive,
  RefreshCw,
  Shield,
  CreditCard,
  Bell,
} from 'lucide-react';

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'MAIN',
    items: [
      {
        title: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
      {
        title: 'Events',
        href: '/dashboard/events',
        icon: Calendar,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
      {
        title: 'Sessions',
        href: '/dashboard/sessions',
        icon: PlaySquare,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
      {
        title: 'Orders',
        href: '/dashboard/orders',
        icon: ShoppingCart,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
    ],
  },
  {
    label: 'BOOTH',
    items: [
      {
        title: 'Stations',
        href: '/dashboard/stations',
        icon: Building,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
      {
        title: 'Cameras',
        href: '/dashboard/cameras',
        icon: Camera,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
      {
        title: 'Printers',
        href: '/dashboard/printers',
        icon: Printer,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
      {
        title: 'Print Queue',
        href: '/dashboard/print-queue',
        icon: ClipboardList,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
    ],
  },
  {
    label: 'DESIGN',
    items: [
      {
        title: 'Templates',
        href: '/dashboard/templates',
        icon: Palette,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
      {
        title: 'Frames',
        href: '/dashboard/frames',
        icon: Frame,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
      {
        title: 'Branding',
        href: '/dashboard/branding',
        icon: Image,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
    ],
  },
  {
    label: 'GALLERY',
    items: [
      {
        title: 'Galleries',
        href: '/dashboard/galleries',
        icon: QrCode,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN, UserRole.OPERATOR],
      },
    ],
  },
  {
    label: 'BUSINESS',
    items: [
      {
        title: 'Packages',
        href: '/dashboard/packages',
        icon: ShoppingCart,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
      {
        title: 'Customers',
        href: '/dashboard/customers',
        icon: Users,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
      {
        title: 'Analytics',
        href: '/dashboard/analytics',
        icon: BarChart3,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN, UserRole.OPERATOR],
      },
    ],
  },
  {
    label: 'TEAM',
    items: [
      {
        title: 'Operators',
        href: '/dashboard/operators',
        icon: Users,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
    ],
  },
  {
    label: 'SYSTEM',
    items: [
      {
        title: 'Notifications',
        href: '/dashboard/notifications',
        icon: Bell,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN, UserRole.OPERATOR],
      },
      {
        title: 'Audit Logs',
        href: '/dashboard/audit-logs',
        icon: Shield,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
      {
        title: 'Hardware',
        href: '/dashboard/hardware',
        icon: HardDrive,
        roles: [
          UserRole.PLATFORM_OWNER,
          UserRole.TENANT_ADMIN,
          UserRole.OPERATOR,
        ],
      },
      {
        title: 'Integrations',
        href: '/dashboard/integrations',
        icon: RefreshCw,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
      {
        title: 'Subscription',
        href: '/dashboard/subscription',
        icon: CreditCard,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
      {
        title: 'Settings',
        href: '/dashboard/settings',
        icon: Settings,
        roles: [UserRole.PLATFORM_OWNER, UserRole.TENANT_ADMIN],
      },
    ],
  },
];

export function getNavSectionsForRole(role: UserRole): NavSection[] {
  const availableRoutes = new Set([
    '/dashboard', '/dashboard/events', '/dashboard/sessions',
    '/dashboard/stations', '/dashboard/cameras', '/dashboard/printers',
    '/dashboard/print-queue',
    '/dashboard/packages', '/dashboard/orders', '/dashboard/customers',
    '/dashboard/galleries', '/dashboard/analytics',
     '/dashboard/notifications', '/dashboard/audit-logs', '/dashboard/operators', '/dashboard/subscription',
  ]);
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => availableRoutes.has(item.href) && item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);
}
