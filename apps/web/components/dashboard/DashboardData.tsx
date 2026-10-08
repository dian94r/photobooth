"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { PrinterSettingsCard } from "@/components/printer/PrinterSettingsCard";

interface DashboardDevice {
  name: string;
  model: string | null;
  status: string;
}

interface DashboardSummary {
  generatedAt: string;
  tenantName: string | null;
  activeEventName: string | null;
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
  stations: Array<{
    id: string;
    name: string;
    status: string;
    agentVersion: string | null;
    lastSeenAt: string | null;
    heartbeatCurrent: boolean;
    camera: DashboardDevice | null;
    printer: DashboardDevice | null;
  }>;
  recentSessions: Array<{
    id: string;
    code: string;
    customerName: string | null;
    status: string;
    stationName: string | null;
    createdAt: string;
    galleryTokenIssued: boolean;
    galleryOpened: boolean;
  }>;
  printJobs: Array<{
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
  }>;
  auditEvents: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    actorEmail: string | null;
    createdAt: string;
  }>;
}

function statusClass(status: string) {
  switch (status.toUpperCase()) {
    case "ONLINE":
    case "READY":
    case "BUSY":
    case "PRINTED":
    case "COMPLETED":
      return "border-success/20 bg-success/10 text-success";
    case "OFFLINE":
    case "ERROR":
    case "FAILED":
    case "CANCELLED":
      return "border-rose-500/20 bg-rose-500/10 text-rose-400";
    default:
      return "border-amber-500/20 bg-amber-500/10 text-amber-300";
  }
}

function relativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Waktu tidak tersedia";

  const elapsedSeconds = (timestamp - Date.now()) / 1000;
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
    ["second", 1],
  ];
  const formatter = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

  for (const [unit, secondsPerUnit] of units) {
    if (Math.abs(elapsedSeconds) >= secondsPerUnit || unit === "second") {
      return formatter.format(
        Math.round(elapsedSeconds / secondsPerUnit),
        unit,
      );
    }
  }

  return formatter.format(0, "second");
}

function sessionGrowth(today: number, yesterday: number) {
  if (yesterday === 0) {
    return today === 0 ? "Tidak ada sesi kemarin" : "Ada sesi baru hari ini";
  }

  const percentage = Math.round(((today - yesterday) / yesterday) * 100);
  return `${percentage > 0 ? "+" : ""}${percentage}% dibanding kemarin`;
}

function DeviceSummary({ device }: { device: DashboardDevice | null }) {
  if (!device) return <span className="text-foreground-muted">Belum terhubung</span>;

  return (
    <span>
      {device.name}
      {device.model ? ` · ${device.model}` : ""}
      <span className="text-foreground-muted"> · {device.status}</span>
    </span>
  );
}

export function DashboardData() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadDashboard = async () => {
      setIsLoading(true);
      setError(null);
      setData(null);

      try {
        const response = await fetch("/api/dashboard", {
          signal: controller.signal,
          cache: "no-store",
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load dashboard data.");
        }

        setData(result as DashboardSummary);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load dashboard data.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadDashboard();
    return () => controller.abort();
  }, [retryKey]);

  if (isLoading) {
    return (
      <div className="space-y-8" aria-busy="true" aria-live="polite">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl border border-border/80 bg-surface/60"
            />
          ))}
        </div>
        <p className="text-sm text-foreground-secondary">Memuat data dashboard...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        className="flex flex-col items-start gap-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-6"
        role="alert"
      >
        <div>
          <h2 className="font-semibold text-foreground">
            Unable to load dashboard data
          </h2>
          <p className="mt-1 text-sm text-rose-200/80">
            {error || "Silakan coba lagi."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRetryKey((key) => key + 1)}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-accent px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Coba lagi
        </button>
      </div>
    );
  }

  const { metrics } = data;

  return (
    <div className="space-y-8">
      <p className="text-sm text-foreground-secondary">
        Tenant: {data.tenantName || "Tidak tersedia"}
        <span className="mx-2 text-foreground-muted">•</span>
        Event aktif: {data.activeEventName || "Tidak ada event aktif"}
      </p>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
        <div className="rounded-2xl border border-border/80 bg-surface/60 p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
            Active Stations
          </div>
          <div className="mt-2 text-3xl font-extrabold text-success">
            {metrics.activeStations} / {metrics.totalStations}
          </div>
          <div className="mt-1 text-xs text-foreground-muted">
            {metrics.currentHeartbeats}/{metrics.totalStations} heartbeat
            diterima dalam {metrics.heartbeatWindowSeconds} detik
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-surface/60 p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
            Sessions Today
          </div>
          <div className="mt-2 text-3xl font-extrabold text-foreground">
            {metrics.sessionsToday}
          </div>
          <div className="mt-1 text-xs text-success">
            {sessionGrowth(metrics.sessionsToday, metrics.sessionsYesterday)}
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-surface/60 p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
            Physical Prints
          </div>
          <div className="mt-2 text-3xl font-extrabold text-primary">
            {metrics.physicalPrints}
          </div>
          <div className="mt-1 text-xs text-foreground-muted">
            {metrics.reprints} reprints recorded
          </div>
        </div>

        <div className="rounded-2xl border border-border/80 bg-surface/60 p-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-foreground-secondary">
            Gallery Downloads
          </div>
          <div className="mt-2 text-3xl font-extrabold text-violet-400">
            {metrics.galleryDownloads}
          </div>
          <div className="mt-1 text-xs text-foreground-muted">
            Token conversion:{" "}
            {metrics.tokenConversion === null
              ? "Belum ada token"
              : `${metrics.tokenConversion}% (${metrics.openedTokens}/${metrics.issuedTokens} dibuka)`}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-border/80 bg-surface/60 p-6">
            <h2 className="mb-4 text-lg font-bold text-foreground">
              Station Fleet Status
            </h2>
            {data.stations.length > 0 ? (
              <div className="divide-y divide-divider/80">
                {data.stations.map((station) => (
                  <div
                    key={station.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-4">
                      <div
                        className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${station.heartbeatCurrent ? "bg-success shadow-sm shadow-success/50" : "bg-foreground-muted"}`}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground">
                          {station.name}
                        </div>
                        <div className="mt-1 break-words text-xs text-foreground-secondary">
                          Camera: <DeviceSummary device={station.camera} />
                        </div>
                        <div className="break-words text-xs text-foreground-secondary">
                          Printer: <DeviceSummary device={station.printer} />
                        </div>
                        <div className="mt-1 text-xs text-foreground-muted">
                          Agent {station.agentVersion || "—"} · Last heartbeat:{" "}
                          {station.lastSeenAt
                            ? relativeTime(station.lastSeenAt)
                            : "Belum ada"}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 pl-7 sm:pl-0">
                      <span
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${statusClass(station.status)}`}
                      >
                        {station.status}
                      </span>
                      <Link
                        href={`/booth/${encodeURIComponent(station.id)}`}
                        className="text-xs text-primary hover:underline"
                      >
                        Open Station
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-foreground-muted">
                No stations configured.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border/80 bg-surface/60 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                Recent Photobooth Sessions
              </h2>
              <Link
                href="/sessions"
                className="text-xs text-primary hover:underline"
              >
                View All &rarr;
              </Link>
            </div>
            {data.recentSessions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs uppercase text-foreground-secondary">
                      <th className="pb-3 pr-4">Session Code</th>
                      <th className="pb-3 pr-4">Customer</th>
                      <th className="pb-3 pr-4">Station</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 pr-4">Gallery</th>
                      <th className="pb-3 text-right">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider/60 text-foreground">
                    {data.recentSessions.map((session) => (
                      <tr key={session.id}>
                        <td className="py-3.5 pr-4 font-mono text-foreground">
                          {session.code}
                        </td>
                        <td className="py-3.5 pr-4">
                          {session.customerName || "Guest"}
                        </td>
                        <td className="py-3.5 pr-4">
                          {session.stationName || "—"}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`rounded border px-2 py-0.5 text-xs ${statusClass(session.status)}`}
                          >
                            {session.status}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-foreground-secondary">
                          {session.galleryOpened
                            ? "Opened"
                            : session.galleryTokenIssued
                              ? "Issued"
                              : "No token"}
                        </td>
                        <td className="py-3.5 text-right text-xs text-foreground-muted">
                          {relativeTime(session.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-foreground-muted">
                No recent sessions.
              </p>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <PrinterSettingsCard />

          <section className="rounded-2xl border border-border/80 bg-surface/60 p-6">
            <h2 className="mb-4 text-lg font-bold text-foreground">
              Print Spooler Monitor
            </h2>
            {data.printJobs.length > 0 ? (
              <div className="space-y-3">
                {data.printJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-xl border border-border/60 bg-accent/50 p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          className="truncate font-mono text-xs text-foreground-secondary"
                          title={job.id}
                        >
                          Job #{job.id.slice(0, 8)} · {job.copies}{" "}
                          {job.copies === 1 ? "copy" : "copies"}
                        </div>
                        <div className="mt-1 text-sm font-semibold text-foreground">
                          Session {job.sessionCode || job.id.slice(0, 8)}
                        </div>
                        <div className="mt-1 text-xs text-foreground-secondary">
                          {job.stationName || "Station unavailable"} ·{" "}
                          {job.printerName || job.printerId}
                        </div>
                        <div className="mt-1 text-xs text-foreground-muted">
                          Updated {relativeTime(job.updatedAt)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-xs ${statusClass(job.status)}`}
                      >
                        {job.status}
                      </span>
                    </div>
                    {job.errorMessage && (
                      <p className="mt-2 break-words text-xs text-rose-300">
                        {job.errorMessage}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-foreground-muted">
                No recent print jobs.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border/80 bg-surface/60 p-6">
            <h2 className="mb-4 text-lg font-bold text-foreground">
              Security & Audit Feed
            </h2>
            {data.auditEvents.length > 0 ? (
              <div className="space-y-3 font-mono text-xs text-foreground-secondary">
                {data.auditEvents.map((event) => (
                  <div
                    key={event.id}
                    className="border-l-2 border-primary pl-3"
                  >
                    <div className="break-words text-foreground">
                      {event.action}
                    </div>
                    <div className="mt-1 break-words text-foreground-muted">
                      {event.actorEmail || event.entityType} ·{" "}
                      {event.entityId.slice(0, 8)} ·{" "}
                      {relativeTime(event.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-foreground-muted">
                No recent security events.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
