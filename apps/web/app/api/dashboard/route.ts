import { NextResponse } from "next/server";
import { SYSTEM_DEFAULTS } from "@photobooth/shared";
import type { Database } from "@photobooth/database";
import { apiError, requireOperations, stationStatus } from "@/lib/backend/operations";

export const dynamic = "force-dynamic";

type DashboardStation = Pick<
  Database["public"]["Tables"]["stations"]["Row"],
  | "id"
  | "name"
  | "status"
  | "camera_id"
  | "printer_id"
  | "agent_version"
  | "last_seen_at"
  | "event_id"
>;
type DashboardDevice = Pick<
  Database["public"]["Tables"]["devices"]["Row"],
  "id" | "device_type" | "name" | "model" | "status"
>;
type DashboardSession = Pick<
  Database["public"]["Tables"]["sessions"]["Row"],
  | "id"
  | "session_code"
  | "customer_name"
  | "status"
  | "station_id"
  | "created_at"
>;
type DashboardPrintJob = Pick<
  Database["public"]["Tables"]["print_jobs"]["Row"],
  | "id"
  | "session_id"
  | "station_id"
  | "printer_id"
  | "status"
  | "copies"
  | "retries"
  | "error_message"
  | "created_at"
  | "updated_at"
>;
type DashboardToken = Pick<
  Database["public"]["Tables"]["public_tokens"]["Row"],
  "session_id" | "access_count"
>;
type DashboardRelatedSession = Pick<
  Database["public"]["Tables"]["sessions"]["Row"],
  "id" | "session_code"
>;
type DashboardAuditEvent = Pick<
  Database["public"]["Tables"]["audit_logs"]["Row"],
  "id" | "action" | "entity_type" | "entity_id" | "actor_email" | "created_at"
>;

interface DashboardAlert {
  id: string;
  severity: "critical" | "warning" | "info";
  title: string;
  message: string;
  actionLabel: string;
  actionHref: string;
}

function formatDateTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export async function GET() {
  try {
    const context = await requireOperations();
    const { supabase, user, tenantId } = context;
    let allowedStationIds: Set<string> | null = null;
    if (context.role === 'OPERATOR') {
      const assignments = await (supabase as any).from('operator_assignments').select('station_id').eq('tenant_id', tenantId).eq('profile_id', context.entitlements.profileId).eq('active', true);
      if (assignments.error) return NextResponse.json({ error: 'Unable to load dashboard data.' }, { status: 500 });
      allowedStationIds = new Set((assignments.data ?? []).map((row: { station_id: string }) => row.station_id));
    }
    const now = new Date();
    const nowIso = now.toISOString();
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setUTCDate(yesterdayStart.getUTCDate() - 1);

    const [
      stationsResult,
      devicesResult,
      sessionsTodayResult,
      sessionsYesterdayResult,
      recentSessionsResult,
      printedCopiesResult,
      reprintsResult,
      issuedTokensResult,
      openedTokensResult,
      downloadsResult,
      recentPrintJobsResult,
      auditEventsResult,
      profileResult,
      activeEventResult,
      printsTodayResult,
      reprintsTodayResult,
      galleryViewsTodayResult,
      queueWaitingResult,
      queuePrintingResult,
      queueCompletedResult,
      queueFailedResult,
    ] = await Promise.all([
      supabase
        .from("stations")
        .select(
          "id, name, status, camera_id, printer_id, agent_version, last_seen_at, event_id",
        )
        .eq("tenant_id", tenantId)
        .order("name", { ascending: true }),
      supabase.from("devices").select("id, device_type, name, model, status").eq("tenant_id", tenantId),
      supabase
        .from("sessions")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .gte("created_at", todayStart.toISOString())
        .lt("created_at", tomorrowStart.toISOString()),
      supabase
        .from("sessions")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .gte("created_at", yesterdayStart.toISOString())
        .lt("created_at", todayStart.toISOString()),
      supabase
        .from("sessions")
        .select(
          "id, session_code, customer_name, status, station_id, created_at",
        )
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("print_jobs")
        .select("copies")
        .eq("tenant_id", tenantId)
        .eq("status", "PRINTED")
        .order("created_at", { ascending: true })
        .range(0, 999),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("action", "REPRINT"),
      supabase
        .from("public_tokens")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId),
      supabase
        .from("public_tokens")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .gt("access_count", 0),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("action", "GALLERY_DOWNLOAD"),
      supabase
        .from("print_jobs")
        .select(
          "id, session_id, station_id, printer_id, status, copies, retries, error_message, created_at, updated_at",
        )
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("audit_logs")
        .select("id, action, entity_type, entity_id, actor_email, created_at")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("profiles")
        .select("tenant_id")
        .eq("tenant_id", tenantId)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("events")
        .select(
          "id, name, code, description, start_date, end_date, is_active, retention_days",
        )
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("start_date", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("print_jobs")
        .select("copies")
        .eq("tenant_id", tenantId)
        .eq("status", "PRINTED")
        .gte("created_at", todayStart.toISOString())
        .lt("created_at", tomorrowStart.toISOString()),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("action", "REPRINT")
        .gte("created_at", todayStart.toISOString())
        .lt("created_at", tomorrowStart.toISOString()),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("action", "GALLERY_DOWNLOAD")
        .gte("created_at", todayStart.toISOString())
        .lt("created_at", tomorrowStart.toISOString()),
      supabase
        .from("print_jobs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .in("status", ["QUEUED", "PROCESSING", "RETRYING"]),
      supabase
        .from("print_jobs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("status", "PRINTING"),
      supabase
        .from("print_jobs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("status", "PRINTED"),
      supabase
        .from("print_jobs")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("status", "FAILED"),
    ]);

    const queryErrors = [
      stationsResult.error,
      devicesResult.error,
      sessionsTodayResult.error,
      sessionsYesterdayResult.error,
      recentSessionsResult.error,
      printedCopiesResult.error,
      reprintsResult.error,
      issuedTokensResult.error,
      openedTokensResult.error,
      downloadsResult.error,
      recentPrintJobsResult.error,
      auditEventsResult.error,
      profileResult.error,
      activeEventResult.error,
      printsTodayResult.error,
      reprintsTodayResult.error,
      galleryViewsTodayResult.error,
      queueWaitingResult.error,
      queuePrintingResult.error,
      queueCompletedResult.error,
      queueFailedResult.error,
    ].filter(Boolean);

    if (queryErrors.length > 0) {
      console.error(
        "[GET /api/dashboard] Query failed:",
        queryErrors[0]?.message,
      );
      return NextResponse.json(
        { error: "Unable to load dashboard data." },
        { status: 500 },
      );
    }

    const printPageSize = 1000;
    let printedCopies = (printedCopiesResult.data ?? []) as unknown as Array<{
      copies: number;
    }>;
    let physicalPrints = printedCopies.reduce(
      (total, job) => total + job.copies,
      0,
    );
    let printOffset = printedCopies.length;

    while (printedCopies.length === printPageSize) {
      const { data: nextPage, error: nextPageError } = await supabase
        .from("print_jobs")
        .select("copies")
        .eq("tenant_id", tenantId)
        .eq("status", "PRINTED")
        .order("created_at", { ascending: true })
        .range(printOffset, printOffset + printPageSize - 1);

      if (nextPageError) {
        console.error(
          "[GET /api/dashboard] Printed copies query failed:",
          nextPageError.message,
        );
        return NextResponse.json(
          { error: "Unable to load dashboard data." },
          { status: 500 },
        );
      }

      printedCopies = (nextPage ?? []) as unknown as Array<{ copies: number }>;
      physicalPrints += printedCopies.reduce(
        (total, job) => total + job.copies,
        0,
      );
      printOffset += printedCopies.length;
    }

    const stations = ((stationsResult.data ?? []) as DashboardStation[]).filter(station => !allowedStationIds || allowedStationIds.has(station.id)).map(stationStatus);
    const devices = ((devicesResult.data ?? []) as DashboardDevice[]).map(device => {
      const linked = stations.filter(station => (device.device_type === 'CAMERA' ? station.camera_id : station.printer_id) === device.id);
      const anyHeartbeat = linked.some(station => !!station.last_seen_at);
      const fresh = linked.some(station => station.status !== 'OFFLINE');
      return { ...device, status: anyHeartbeat && !fresh ? 'OFFLINE' : 'UNKNOWN' };
    });
    const recentSessions = ((recentSessionsResult.data ?? []) as unknown as DashboardSession[]).filter(session => !allowedStationIds || allowedStationIds.has(session.station_id));
    const recentPrintJobs = ((recentPrintJobsResult.data ?? []) as unknown as DashboardPrintJob[]).filter(job => !allowedStationIds || allowedStationIds.has(job.station_id));
    const profile = profileResult.data as unknown as {
      tenant_id: string;
    } | null;
    const sessionIds = recentSessions.map((session) => session.id);
    const printSessionIds = recentPrintJobs.map((job) => job.session_id);
    const relatedSessionIds = [...new Set([...sessionIds, ...printSessionIds])];

    const [
      sessionTokensResult,
      relatedSessionsResult,
      tenantResult,
      activeEventStationCountResult,
    ] = await Promise.all([
      supabase
        .from("public_tokens")
        .select("session_id, access_count")
        .eq("tenant_id", tenantId)
        .in("session_id", relatedSessionIds),
      supabase
        .from("sessions")
        .select("id, session_code")
        .eq("tenant_id", tenantId)
        .in("id", printSessionIds),
      profile?.tenant_id
        ? supabase
            .from("tenants")
            .select("name")
            .eq("id", profile.tenant_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("stations")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .not("last_seen_at", "is", null)
        .gte(
          "last_seen_at",
          new Date(now.getTime() - SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS).toISOString(),
        ),
    ]);

    const relatedQueryErrors = [
      sessionTokensResult.error,
      relatedSessionsResult.error,
      tenantResult.error,
      activeEventStationCountResult.error,
    ].filter(Boolean);

    if (relatedQueryErrors.length > 0) {
      console.error(
        "[GET /api/dashboard] Related query failed:",
        relatedQueryErrors[0]?.message,
      );
      return NextResponse.json(
        { error: "Unable to load dashboard data." },
        { status: 500 },
      );
    }

    const deviceById = new Map(devices.map((device) => [device.id, device]));
    const stationById = new Map(
      stations.map((station) => [station.id, station]),
    );
    const sessionTokens = (sessionTokensResult.data ??
      []) as unknown as DashboardToken[];
    const relatedSessions = (relatedSessionsResult.data ??
      []) as unknown as DashboardRelatedSession[];
    const tenant = tenantResult.data as unknown as { name: string } | null;
    const activeEvent = activeEventResult.data as unknown as {
      id: string;
      name: string;
      code: string;
      description: string | null;
      start_date: string;
      end_date: string;
      is_active: boolean;
      retention_days: number;
    } | null;
    const auditEvents = context.role === 'OPERATOR' ? [] : (auditEventsResult.data ?? []) as unknown as DashboardAuditEvent[];
    const sessionCodes = new Map(
      relatedSessions.map((session) => [session.id, session.session_code]),
    );
    const tokenStateBySession = new Map<
      string,
      { issued: boolean; opened: boolean }
    >();

    for (const token of sessionTokens) {
      const state = tokenStateBySession.get(token.session_id) ?? {
        issued: true,
        opened: false,
      };
      state.opened ||= token.access_count > 0;
      tokenStateBySession.set(token.session_id, state);
    }

    const heartbeatTimeoutMs = SYSTEM_DEFAULTS.HEARTBEAT_TIMEOUT_MS;
    const hasFreshHeartbeat = (lastSeenAt: string | null) => {
      if (!lastSeenAt) return false;
      const ageMs = now.getTime() - new Date(lastSeenAt).getTime();
      return ageMs >= 0 && ageMs <= heartbeatTimeoutMs;
    };
    const currentHeartbeatCount = stations.filter((station) =>
      hasFreshHeartbeat(station.last_seen_at),
    ).length;
    const activeStationCount = stations.filter(
      (station) =>
        station.status === 'READY' &&
        hasFreshHeartbeat(station.last_seen_at),
    ).length;
    const sessionsToday = sessionsTodayResult.count ?? 0;
    const printsToday = (printsTodayResult.data ?? []).reduce((total, job) => total + (job.copies ?? 0), 0);
    const sessionsYesterday = sessionsYesterdayResult.count ?? 0;
    const issuedTokens = issuedTokensResult.count ?? 0;
    const openedTokens = openedTokensResult.count ?? 0;

    const alerts: DashboardAlert[] = [];

    for (const station of stations) {
      const camera = station.camera_id
        ? deviceById.get(station.camera_id)
        : null;
      const printer = station.printer_id
        ? deviceById.get(station.printer_id)
        : null;

      if (station.status === "OFFLINE" || !hasFreshHeartbeat(station.last_seen_at)) {
        alerts.push({
          id: `station-offline-${station.id}`,
          severity: "critical",
          title: `${station.name} offline`,
          message:
            "Station has not reported a heartbeat recently. Check the agent and network.",
          actionLabel: "Open Station",
          actionHref: `/dashboard/stations`,
        });
      }

      if (camera && camera.status !== "ONLINE" && camera.status !== "READY") {
        alerts.push({
          id: `camera-${station.id}`,
          severity: "warning",
          title: `${station.name} camera ${camera.status.toLowerCase()}`,
          message: `${camera.name} is not ready. Reconnect the camera before the next session.`,
          actionLabel: "Diagnose",
          actionHref: `/dashboard/cameras`,
        });
      }

      if (printer && printer.status === "PAPER_OUT") {
        alerts.push({
          id: `printer-paper-${station.id}`,
          severity: "warning",
          title: `${printer.name} paper low`,
          message: "Printer is out of paper or ribbon. Refill before the queue runs dry.",
          actionLabel: "Open Printers",
          actionHref: `/dashboard/printers`,
        });
      } else if (printer && printer.status !== "READY" && printer.status !== "ONLINE" && printer.status !== "PRINTING") {
        alerts.push({
          id: `printer-${station.id}`,
          severity: "warning",
          title: `${printer.name} ${printer.status.toLowerCase()}`,
          message: "Printer is not ready. Check power, connection, and consumables.",
          actionLabel: "Diagnose",
          actionHref: `/dashboard/printers`,
        });
      }
    }

    const failedPrintJobs = recentPrintJobs.filter(
      (job) => job.status === "FAILED",
    );
    for (const job of failedPrintJobs) {
      alerts.push({
        id: `print-failed-${job.id}`,
        severity: "critical",
        title: "Print failed",
        message:
          job.error_message ||
          `Print job for session ${sessionCodes.get(job.session_id) || job.id.slice(0, 8)} failed. Retry from Print Center.`,
        actionLabel: "Open Print Center",
        actionHref: `/dashboard/print-queue`,
      });
    }

    const printQueue = {
      waiting: queueWaitingResult.count ?? 0,
      printing: queuePrintingResult.count ?? 0,
      completed: queueCompletedResult.count ?? 0,
      failed: queueFailedResult.count ?? 0,
    };

    return NextResponse.json({
      generatedAt: nowIso,
      tenantName: tenant?.name ?? null,
      activeEventName: activeEvent?.name ?? null,
      activeEvent: activeEvent
        ? {
            id: activeEvent.id,
            name: activeEvent.name,
            code: activeEvent.code,
            description: activeEvent.description,
            startDate: activeEvent.start_date,
            endDate: activeEvent.end_date,
            isActive: activeEvent.is_active,
            retentionDays: activeEvent.retention_days,
            stationCount: stations.filter(
              (station) => station.event_id === activeEvent.id,
            ).length,
            readyStationCount: stations.filter(
              (station) =>
                station.event_id === activeEvent.id &&
                station.status === 'READY' &&
                hasFreshHeartbeat(station.last_seen_at),
            ).length,
          }
        : null,
      metrics: {
        activeStations: activeStationCount,
        totalStations: stations.length,
        currentHeartbeats: currentHeartbeatCount,
        heartbeatWindowSeconds: Math.round(heartbeatTimeoutMs / 1000),
        sessionsToday,
        sessionsYesterday,
        physicalPrints,
        reprints: reprintsResult.count ?? 0,
        galleryDownloads: downloadsResult.count ?? 0,
        issuedTokens,
        openedTokens,
        tokenConversion:
          issuedTokens > 0
            ? Math.round((openedTokens / issuedTokens) * 100)
            : null,
      },
      today: {
        sessions: sessionsToday,
        prints: printsToday,
        reprints: reprintsTodayResult.count ?? 0,
        galleryViews: galleryViewsTodayResult.count ?? 0,
        revenue: null,
      },
      printQueue,
      alerts,
      stations: stations.map((station) => {
        const camera = station.camera_id
          ? deviceById.get(station.camera_id)
          : null;
        const printer = station.printer_id
          ? deviceById.get(station.printer_id)
          : null;

        return {
          id: station.id,
          name: station.name,
          status: station.status,
          agentVersion: station.agent_version,
          lastSeenAt: formatDateTime(station.last_seen_at),
          heartbeatCurrent: hasFreshHeartbeat(station.last_seen_at),
          camera: camera
            ? { name: camera.name, model: camera.model, status: camera.status }
            : null,
          printer: printer
            ? {
                name: printer.name,
                model: printer.model,
                status: printer.status,
              }
            : null,
        };
      }),
      recentSessions: recentSessions.map((session) => ({
        id: session.id,
        code: session.session_code,
        customerName: session.customer_name,
        status: session.status,
        stationName: stationById.get(session.station_id)?.name ?? null,
        createdAt: session.created_at,
        galleryTokenIssued:
          tokenStateBySession.get(session.id)?.issued ?? false,
        galleryOpened: tokenStateBySession.get(session.id)?.opened ?? false,
      })),
      printJobs: recentPrintJobs.map((job) => ({
        id: job.id,
        sessionCode: sessionCodes.get(job.session_id) ?? null,
        stationName: stationById.get(job.station_id)?.name ?? null,
        printerId: job.printer_id,
        printerName: deviceById.get(job.printer_id)?.name ?? null,
        status: job.status,
        copies: job.copies,
        retries: job.retries,
        errorMessage: job.error_message,
        createdAt: job.created_at,
        updatedAt: job.updated_at,
      })),
      auditEvents: auditEvents.map((event) => ({
        id: event.id,
        action: event.action,
        entityType: event.entity_type,
        entityId: event.entity_id,
        actorEmail: event.actor_email,
        createdAt: event.created_at,
      })),
    });
  } catch (error) {
    return apiError(error);
  }
}
