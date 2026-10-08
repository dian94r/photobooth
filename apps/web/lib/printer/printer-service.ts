import { qzAdapter } from './qz-adapter';
import type { IPrinterService, PrintOptions, PrintResult } from './types';

const STORAGE_KEY_SELECTED_PRINTER = 'photobooth_selected_printer';

export class PrinterService implements IPrinterService {
  private adapter: IPrinterService;

  constructor(adapter: IPrinterService = qzAdapter) {
    this.adapter = adapter;
  }

  public async connect(): Promise<boolean> {
    return this.adapter.connect();
  }

  public async disconnect(): Promise<void> {
    return this.adapter.disconnect();
  }

  public isConnected(): boolean {
    return this.adapter.isConnected();
  }

  public async findPrinters(): Promise<string[]> {
    return this.adapter.findPrinters();
  }

  public async getDefaultPrinter(): Promise<string | null> {
    return this.adapter.getDefaultPrinter();
  }

  public async printImage(
    printerName: string,
    imageBase64OrUrl: string,
    options?: PrintOptions
  ): Promise<PrintResult> {
    return this.adapter.printImage(printerName, imageBase64OrUrl, options);
  }

  public async testPrint(printerName: string): Promise<PrintResult> {
    return this.adapter.testPrint(printerName);
  }

  // Persistence helpers for operator convenience
  public getStoredPrinter(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem(STORAGE_KEY_SELECTED_PRINTER);
    } catch {
      return null;
    }
  }

  public setStoredPrinter(printerName: string): void {
    if (typeof window === 'undefined') return;
    try {
      if (printerName) {
        localStorage.setItem(STORAGE_KEY_SELECTED_PRINTER, printerName);
      } else {
        localStorage.removeItem(STORAGE_KEY_SELECTED_PRINTER);
      }
    } catch {
      // Ignore localStorage exceptions in private mode
    }
  }
}

// Global singleton service
export const printerService = new PrinterService();
