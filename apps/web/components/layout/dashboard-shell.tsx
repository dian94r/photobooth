'use client';

import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { UserRole } from '@photobooth/shared';
import { DashboardLayout } from './dashboard-layout';

export type DashboardViewer = {
  userRole: UserRole; userName?: string; userEmail?: string; userAvatar?: string;
  tenantName?: string; activeEventName?: string | null;
};
const ViewerUpdates = createContext<Dispatch<SetStateAction<DashboardViewer>> | null>(null);

export function DashboardShellClient({ initialViewer, children }: { initialViewer: DashboardViewer; children: ReactNode }) {
  const [viewer, setViewer] = useState(initialViewer);
  return <ViewerUpdates.Provider value={setViewer}><DashboardLayout {...viewer}>{children}</DashboardLayout></ViewerUpdates.Provider>;
}

export function DashboardViewerSync({ viewer, children }: { viewer: DashboardViewer; children: ReactNode }) {
  const update = useContext(ViewerUpdates);
  useEffect(() => {
    update?.(current => Object.keys(viewer).every(key => current[key as keyof DashboardViewer] === viewer[key as keyof DashboardViewer]) ? current : viewer);
  }, [update, viewer]);
  return <>{children}</>;
}
