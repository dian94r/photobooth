'use client';

import React, { useState } from 'react';
import { Printer, RefreshCw, CheckCircle2, AlertCircle, Play, Wifi, WifiOff } from 'lucide-react';
import { usePrinter } from '@/lib/printer/usePrinter';

export function PrinterSettingsCard() {
  const {
    status,
    isConnected,
    isConnecting,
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
  } = usePrinter();

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleTestPrint = async () => {
    setNotification(null);
    const result = await testPrint();
    if (result.success) {
      setNotification({
        type: 'success',
        message: result.message || 'Printer berhasil terhubung. Test print berhasil dikirim.',
      });
    } else {
      setNotification({
        type: 'error',
        message: result.message || 'Test print gagal. Periksa: QZ Tray sedang berjalan, printer menyala dan terhubung.',
      });
    }
  };

  return (
    <div className="p-6 bg-slate-900/60 border border-slate-800/80 rounded-2xl shadow-xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Local Printer (QZ Tray)</h2>
            <p className="text-xs text-slate-400">Integrasi printer photobooth lokal melalui QZ Tray bridge</p>
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-2">
          {isConnected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Connected
            </span>
          ) : isConnecting ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Connecting...
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
              <span className="w-2 h-2 rounded-full bg-slate-500" />
              Disconnected
            </span>
          )}
        </div>
      </div>

      {/* Warning/Error message if QZ Tray is not running */}
      {errorMessage && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/25 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-sm font-semibold text-amber-300">QZ Tray Tidak Terdeteksi</div>
            <p className="text-xs text-amber-200/80 leading-relaxed">
              {errorMessage}
            </p>
          </div>
        </div>
      )}

      {/* Main Settings Form */}
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
            Pilih Printer Aktif
          </label>
          <div className="flex gap-2">
            <select
              value={selectedPrinter || ''}
              onChange={(e) => selectPrinter(e.target.value)}
              disabled={!isConnected || printers.length === 0}
              className="flex-1 px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {printers.length === 0 ? (
                <option value="">{isConnected ? 'Tidak ada printer terdeteksi' : 'Hubungkan QZ Tray terlebih dahulu'}</option>
              ) : (
                printers.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))
              )}
            </select>

            <button
              onClick={refreshPrinters}
              disabled={isConnecting}
              title="Refresh daftar printer"
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition flex items-center justify-center disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isConnecting ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Selected info */}
        {selectedPrinter && (
          <div className="text-xs text-slate-400 flex items-center justify-between px-1">
            <span>Printer Terpilih: <strong className="text-white">{selectedPrinter}</strong></span>
            <span className="text-emerald-400 text-[11px]">Siap digunakan untuk cetak photobooth</span>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="pt-2 flex flex-wrap items-center gap-3">
        {isConnected ? (
          <button
            onClick={disconnect}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white rounded-xl text-sm font-medium transition"
          >
            <WifiOff className="w-4 h-4" />
            Putuskan Koneksi
          </button>
        ) : (
          <button
            onClick={() => connect()}
            disabled={isConnecting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-600/25 disabled:opacity-50"
          >
            <Wifi className="w-4 h-4" />
            {isConnecting ? 'Menghubungkan...' : 'Hubungkan ke QZ Tray'}
          </button>
        )}

        <button
          onClick={handleTestPrint}
          disabled={!isConnected || !selectedPrinter || isPrinting}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-emerald-600/20 ml-auto"
        >
          {isPrinting ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Mengirim Test Print...
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Test Print
            </>
          )}
        </button>
      </div>

      {/* Feedback Notification */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
          )}
          <span>{notification.message}</span>
        </div>
      )}
    </div>
  );
}
