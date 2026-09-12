import { PrinterState, PrintJobState } from '@photobooth/shared';
import { PrinterHardwareInfo, PrintTask } from './printer-status';
import { PrintQueue } from './print-queue';

export class PrinterManager {
  private queue = new PrintQueue();
  private selectedPrinterId: string | null = null;
  private isProcessing = false;
  private hardwarePrinters: Map<string, PrinterHardwareInfo> = new Map();

  constructor() {
    // Register standard photobooth printers
    this.hardwarePrinters.set('dnp-ds620', {
      id: 'dnp-ds620',
      name: 'DNP DS620 Dye-Sublimation Photo Printer',
      model: 'DS620',
      isDefault: true,
      status: PrinterState.READY,
      paperRemaining: 380,
      mediaSize: '4x6 in'
    });
    this.hardwarePrinters.set('fujifilm-ask300', {
      id: 'fujifilm-ask300',
      name: 'Fujifilm ASK-300 Thermal Printer',
      model: 'ASK-300',
      isDefault: false,
      status: PrinterState.ONLINE,
      paperRemaining: 150,
      mediaSize: '4x6 in'
    });
    this.selectedPrinterId = 'dnp-ds620';
  }

  public async discoverPrinters(): Promise<PrinterHardwareInfo[]> {
    return Array.from(this.hardwarePrinters.values());
  }

  public getPrinterStatus(printerId?: string): PrinterHardwareInfo | undefined {
    const id = printerId || this.selectedPrinterId;
    return id ? this.hardwarePrinters.get(id) : undefined;
  }

  public selectPrinter(printerId: string): boolean {
    if (this.hardwarePrinters.has(printerId)) {
      this.selectedPrinterId = printerId;
      return true;
    }
    return false;
  }

  public async print(task: PrintTask): Promise<{ queued: boolean; message?: string }> {
    const printer = this.getPrinterStatus(task.printerId);
    if (!printer) {
      return { queued: false, message: 'Specified printer not found' };
    }

    if (printer.status === PrinterState.PAPER_OUT || printer.status === PrinterState.ERROR) {
      return { queued: false, message: `Printer is in ${printer.status} state` };
    }

    const res = this.queue.enqueue(task);
    if (res.accepted) {
      this.processQueueLoop();
      return { queued: true };
    }
    return { queued: false, message: res.message };
  }

  public async reprint(originalJobId: string, reason: string): Promise<{ queued: boolean; newJobId: string }> {
    const newJobId = `reprint_${Date.now()}`;
    const task: PrintTask = {
      jobId: newJobId,
      idempotencyKey: `reprint_${originalJobId}_${Date.now()}`,
      printerId: this.selectedPrinterId || 'dnp-ds620',
      copies: 1,
      filePathOrUrl: `local_cache_${originalJobId}.jpg`,
      attempts: 0
    };
    console.log(`[PrinterManager] Initiating reprint for job ${originalJobId}. Reason: ${reason}`);
    const res = await this.print(task);
    return { queued: res.queued, newJobId };
  }

  public cancel(jobId: string): void {
    this.queue.updateJobState(jobId, PrintJobState.CANCELLED);
  }

  public retry(jobId: string): void {
    this.queue.updateJobState(jobId, PrintJobState.RETRYING);
    this.processQueueLoop();
  }

  private async processQueueLoop(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      while (true) {
        const nextJob = this.queue.getNextJob();
        if (!nextJob) break;

        this.queue.updateJobState(nextJob.jobId, PrintJobState.PRINTING);
        console.log(`[PrinterManager] Spooling physical print job ${nextJob.jobId} (Copies: ${nextJob.copies})...`);

        // Simulate physical dye-sub print cycle (typically 8.4s)
        await new Promise((r) => setTimeout(r, 2000));

        this.queue.updateJobState(nextJob.jobId, PrintJobState.PRINTED);
        console.log(`[PrinterManager] Job ${nextJob.jobId} successfully PRINTED!`);
      }
    } finally {
      this.isProcessing = false;
    }
  }

  public getQueue(): PrintQueue {
    return this.queue;
  }
}
