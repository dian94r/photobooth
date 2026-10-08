'use client';

import { useState, useEffect, useCallback } from 'react';
import { printerService } from './printer-service';
import type { PrinterConnectionStatus, PrintOptions, PrintResult } from './types';

export function usePrinter() {
  const [status, setStatus] = useState<PrinterConnectionStatus>('disconnected');
  const [printers, setPrinters] = useState<string[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState<string | null>(null);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<PrintResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize stored printer preference
  useEffect(() => {
    const stored = printerService.getStoredPrinter();
    if (stored) {
      setSelectedPrinter(stored);
    }
  }, []);

  const connect = useCallback(async (): Promise<boolean> => {
    setStatus('connecting');
    setErrorMessage(null);
    try {
      const ok = await printerService.connect();
      if (ok) {
        setStatus('connected');
        // Fetch printer list upon connecting
        try {
          const list = await printerService.findPrinters();
          setPrinters(list);

          // Restore stored printer if valid, else pick default or first
          const stored = printerService.getStoredPrinter();
          if (stored && list.includes(stored)) {
            setSelectedPrinter(stored);
          } else {
            const def = await printerService.getDefaultPrinter();
            if (def && list.includes(def)) {
              setSelectedPrinter(def);
              printerService.setStoredPrinter(def);
            } else if (list.length > 0) {
              setSelectedPrinter(list[0]);
              printerService.setStoredPrinter(list[0]);
            }
          }
        } catch (fetchErr: any) {
          console.warn('[usePrinter] Printer list fetch warning:', fetchErr);
        }
        return true;
      } else {
        setStatus('error');
        setErrorMessage('QZ Tray tidak terdeteksi. Pastikan aplikasi QZ Tray sedang berjalan di komputer ini.');
        return false;
      }
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err?.message || 'Gagal menyambungkan ke QZ Tray');
      return false;
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await printerService.disconnect();
    } finally {
      setStatus('disconnected');
    }
  }, []);

  const refreshPrinters = useCallback(async () => {
    setErrorMessage(null);
    try {
      if (!printerService.isConnected()) {
        const ok = await connect();
        if (!ok) return;
      }
      const list = await printerService.findPrinters();
      setPrinters(list);
      if (list.length > 0 && (!selectedPrinter || !list.includes(selectedPrinter))) {
        const def = await printerService.getDefaultPrinter();
        const chosen = def && list.includes(def) ? def : list[0];
        setSelectedPrinter(chosen);
        printerService.setStoredPrinter(chosen);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Gagal memperbarui daftar printer.');
    }
  }, [connect, selectedPrinter]);

  const selectPrinter = useCallback((printerName: string) => {
    setSelectedPrinter(printerName);
    printerService.setStoredPrinter(printerName);
  }, []);

  const testPrint = useCallback(async (): Promise<PrintResult> => {
    if (!selectedPrinter) {
      const errRes: PrintResult = {
        success: false,
        message: 'Silakan pilih printer sebelum melakukan test print.',
      };
      setLastResult(errRes);
      return errRes;
    }

    setIsPrinting(true);
    setErrorMessage(null);
    try {
      const res = await printerService.testPrint(selectedPrinter);
      setLastResult(res);
      if (!res.success) {
        setErrorMessage(res.message || 'Test print gagal.');
      }
      return res;
    } catch (err: any) {
      const failRes: PrintResult = {
        success: false,
        message: `Test print gagal: ${err?.message || 'Terjadi kesalahan sistem.'}`,
      };
      setLastResult(failRes);
      setErrorMessage(failRes.message || null);
      return failRes;
    } finally {
      setIsPrinting(false);
    }
  }, [selectedPrinter]);

  const printImage = useCallback(
    async (imageBase64OrUrl: string, options?: PrintOptions): Promise<PrintResult> => {
      if (!selectedPrinter) {
        return {
          success: false,
          message: 'Printer belum dipilih di pengaturan photobooth.',
        };
      }

      setIsPrinting(true);
      try {
        const res = await printerService.printImage(selectedPrinter, imageBase64OrUrl, options);
        setLastResult(res);
        return res;
      } catch (err: any) {
        const failRes: PrintResult = {
          success: false,
          message: `Gagal mencetak foto: ${err?.message || err}`,
        };
        setLastResult(failRes);
        return failRes;
      } finally {
        setIsPrinting(false);
      }
    },
    [selectedPrinter]
  );

  return {
    status,
    isConnected: status === 'connected',
    isConnecting: status === 'connecting',
    printers,
    selectedPrinter,
    isPrinting,
    lastResult,
    errorMessage,
    connect,
    disconnect,
    refreshPrinters,
    selectPrinter,
    testPrint,
    printImage,
  };
}
