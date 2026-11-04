'use client';

import { useState } from 'react';
import { ToastProvider } from '@/components/ui/toast';
import { MobileHeader, MobileSidebar, Sidebar } from '@/components/layout/sidebar';
import { DashboardHeader } from '@/components/layout/user-avatar';
import { UserRole } from '@photobooth/shared';
import { DashboardContentTransition } from './navigation-feedback';

interface DashboardLayoutProps {
  userRole: UserRole;
  userName?: string;
  userEmail?: string;
  userAvatar?: string;
  tenantName?: string;
  activeEventName?: string | null;
  children: React.ReactNode;
}

export function DashboardLayout({
  userRole,
  userName,
  userEmail,
  userAvatar,
  tenantName,
  activeEventName,
  children,
}: DashboardLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <ToastProvider>
    <div className="flex min-h-dvh bg-background">
      <Sidebar
        userRole={userRole}
        userName={userName}
        userEmail={userEmail}
        userAvatar={userAvatar}
        tenantName={tenantName}
      />

      <MobileSidebar
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        userRole={userRole}
        userName={userName}
        userEmail={userEmail}
        userAvatar={userAvatar}
        tenantName={tenantName}
      />

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader
          onMenuClick={() => setMobileMenuOpen(true)}
          userRole={userRole}
          open={mobileMenuOpen}
        />
        <main className="flex-1">
          <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
            <DashboardHeader
              userName={userName}
              userEmail={userEmail}
              userAvatar={userAvatar}
              userRole={userRole}
              tenantName={tenantName ?? undefined}
              activeEventName={activeEventName ?? null}
              activeEventStatus={activeEventName ? 'ACTIVE' : 'NO_EVENT'}
            />
            <DashboardContentTransition>{children}</DashboardContentTransition>
          </div>
        </main>
      </div>
    </div>
    </ToastProvider>
  );
}
