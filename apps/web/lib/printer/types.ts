export type PrinterConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface PrinterDevice {
  name: string;
  isDefault?: boolean;
}

export interface PrintOptions {
  copies?: number;
  colorType?: 'color' | 'grayscale' | 'blackwhite';
  jobName?: string;
  scaleContent?: boolean;
  size?: { width?: number; height?: number };
  rasterize?: boolean;
  orientation?: 'portrait' | 'landscape';
}

export interface PrintResult {
  success: boolean;
  message?: string;
  jobId?: string;
  error?: string;
}

export interface IPrinterService {
  connect(): Promise<boolean>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  findPrinters(): Promise<string[]>;
  getDefaultPrinter(): Promise<string | null>;
  printImage(printerName: string, imageBase64OrUrl: string, options?: PrintOptions): Promise<PrintResult>;
  testPrint(printerName: string): Promise<PrintResult>;
}
