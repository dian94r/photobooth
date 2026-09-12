import { loadAgentConfig } from './config/agent-config';
import { LocalDatabase } from './database/sqlite';
import { CameraManager } from './camera/camera-manager';
import { WebcamAdapter } from './camera/webcam';
import { SmartphoneCameraAdapter } from './camera/smartphone';
import { DslrCameraAdapter } from './camera/dslr/dslr-adapter';
import { PrinterManager } from './printer/printer-manager';
import { SyncManager } from './sync/sync-manager';
import { LocalAssetStore } from './storage/local-asset-store';
import { StationState, StationHeartbeatPayload, PrinterState } from '@photobooth/shared';

export class LocalAgentApplication {
  private config = loadAgentConfig();
  private db: LocalDatabase;
  private cameraManager: CameraManager;
  private printerManager: PrinterManager;
  private syncManager: SyncManager;
  private assetStore: LocalAssetStore;
  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.db = new LocalDatabase(this.config.sqlitePath);
    this.db.init();
    this.assetStore = new LocalAssetStore(this.config.localAssetsDir);

    this.cameraManager = new CameraManager({
      WEBCAM: new WebcamAdapter(),
      SMARTPHONE: new SmartphoneCameraAdapter(),
      DSLR: new DslrCameraAdapter()
    });

    this.printerManager = new PrinterManager();
    this.syncManager = new SyncManager(this.db.getClient(), this.config);
  }

  public async start(): Promise<void> {
    console.log('=====================================================');
    console.log(' Starting Photobooth Local Agent v2.0');
    console.log(` Station ID: ${this.config.stationId} | Tenant ID: ${this.config.tenantId}`);
    console.log('=====================================================');

    this.db.init();
    await this.recoverUnfinishedJobs();
    this.startHeartbeat();

    console.log('[LocalAgent] Hardware services initialized and operational.');
  }

  private async recoverUnfinishedJobs(): Promise<void> {
    console.log('[Recovery] Checking SQLite for interrupted jobs prior to restart...');
    // Section 14: Load SQLite, find unfinished jobs, validate files, resume operations
    const pendingPrints = this.db.getClient().all<any>("SELECT * FROM local_print_jobs WHERE status = 'PRINTING'");
    if (pendingPrints.length > 0) {
      console.warn(`[Recovery] Found ${pendingPrints.length} interrupted print job(s). Resuming...`);
      for (const job of pendingPrints) {
        this.printerManager.retry(job.id);
      }
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);

    this.heartbeatTimer = setInterval(async () => {
      const printer = this.printerManager.getPrinterStatus();
      const payload: StationHeartbeatPayload = {
        station_id: this.config.stationId,
        agent_version: '2.0.0',
        status: StationState.READY,
        camera_status: this.cameraManager.getStatus(),
        printer_status: printer?.status || (PrinterState.OFFLINE as any),
        last_seen_at: new Date().toISOString(),
        pending_sync_jobs: this.syncManager.getPendingCount()
      };

      // Heartbeat pulse
      // In production: Supabase Realtime broadcast or edge endpoint
    }, this.config.heartbeatIntervalMs);
  }

  public stop(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    console.log('[LocalAgent] Local agent stopped.');
  }

  public getCameraManager(): CameraManager { return this.cameraManager; }
  public getPrinterManager(): PrinterManager { return this.printerManager; }
  public getSyncManager(): SyncManager { return this.syncManager; }
  public getAssetStore(): LocalAssetStore { return this.assetStore; }
}

if (require.main === module) {
  const app = new LocalAgentApplication();
  app.start().catch((err) => {
    console.error('Fatal agent error:', err);
    process.exit(1);
  });
}
