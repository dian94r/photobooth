export interface DashboardDevice {
  name: string;
  model: string | null;
  status: string;
}

export interface DashboardStation {
  id: string;
  name: string;
  status: string;
  agentVersion: string | null;
  lastSeenAt: string | null;
  heartbeatCurrent: boolean;
  camera: DashboardDevice | null;
  printer: DashboardDevice | null;
}

export interface DashboardSession {
  id: string;
  code: string;
  customerName: string | null;
  status: string;
  stationName: string | null;
  createdAt: string;
  galleryTokenIssued: boolean;
  galleryOpened: boolean;
}

export interface DashboardPrintJob {
  id: string;
  sessionCode: string | null;
  stationName: string | null;
  printerId: string;
  printerName: string | null;
  status: string;
  copies: number;
  retries: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  actionLabel: string;
  actionHref: string;
}

export interface DashboardActiveEvent {
  id: string;
  name: string;
  code: string;
  description: string | null;
  startDate: string;
  endDate: string;
  isActive: boolean;
  retentionDays: number;
  stationCount: number;
  readyStationCount: number;
}

export interface DashboardSummary {
  generatedAt: string;
  tenantName: string | null;
  activeEventName: string | null;
  activeEvent: DashboardActiveEvent | null;
  metrics: {
    activeStations: number;
    totalStations: number;
    currentHeartbeats: number;
    heartbeatWindowSeconds: number;
    sessionsToday: number;
    sessionsYesterday: number;
    physicalPrints: number;
    reprints: number;
    galleryDownloads: number;
    issuedTokens: number;
    openedTokens: number;
    tokenConversion: number | null;
  };
  today: {
    sessions: number;
    prints: number;
    reprints: number;
    galleryViews: number;
    revenue: number | null;
  };
  printQueue: {
    waiting: number;
    printing: number;
    completed: number;
    failed: number;
  };
  alerts: DashboardAlert[];
  stations: DashboardStation[];
  recentSessions: DashboardSession[];
  printJobs: DashboardPrintJob[];
  auditEvents: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    actorEmail: string | null;
    createdAt: string;
  }>;
}