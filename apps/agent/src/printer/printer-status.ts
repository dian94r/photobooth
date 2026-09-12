import { PrinterState } from '@photobooth/shared';

export interface PrinterHardwareInfo {
  id: string;
  name: string;
  model: string;
  isDefault: boolean;
  status: PrinterState;
  paperRemaining?: number;
  mediaSize?: string;
}

export interface PrintTask {
  jobId: string;
  idempotencyKey: string;
  printerId: string;
  copies: number;
  filePathOrUrl: string;
  attempts: number;
}
