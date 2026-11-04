import { NavigationFeedbackProvider } from '@/components/layout/navigation-feedback';
import { DashboardShell } from '@/lib/dashboard-wrapper';

export default function DashboardRouteLayout({ children }: { children: React.ReactNode }) {
  return <NavigationFeedbackProvider><DashboardShell>{children}</DashboardShell></NavigationFeedbackProvider>;
}
