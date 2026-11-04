'use client';

import { usePathname } from 'next/navigation';
import { useNavigationData } from '@/components/layout/navigation-feedback';
import { DashboardSkeleton } from '@/components/ui/dashboard-skeleton';
import { useNavigationStore } from '@/stores/useNavigationStore';

export default function DashboardLoading() {
  const pathname = usePathname() ?? '/dashboard';
  const target = useNavigationStore(state => state.target) ?? pathname;
  useNavigationData({ loading: true });
  const segments = target.split('?')[0].split('/').filter(Boolean);
  const variant = segments.length === 1 ? 'overview' : segments.length > 2 ? 'detail'
    : ['cameras', 'printers', 'stations'].includes(segments[1]) ? 'devices'
    : segments[1] === 'analytics' ? 'analytics' : segments[1] === 'subscription' ? 'subscription' : 'table';
  return <DashboardSkeleton variant={variant} />;
}
