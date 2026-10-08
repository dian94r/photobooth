"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useBoothStore } from "@/stores/useBoothStore";
import { SessionState } from "@photobooth/shared";
import { printerService } from "@/lib/printer/printer-service";
import { composePrintableStrip } from "@/lib/printer/strip-composer";
import { ArrowLeft, Printer } from "lucide-react";

// ─── QR Code Component ────────────────────────────────────────────────────────
function QRCodeDisplay({ token }: { token: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryUrl = `${window.location.origin}/gallery/${token}`;

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, galleryUrl, {
        width: 192,
        margin: 2,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
    }
  }, [galleryUrl]);

  return (
    <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col items-center gap-2">
      <div className="text-xs text-indigo-400 font-mono tracking-widest">
        SCAN TO DOWNLOAD DIGITAL GALLERY
      </div>
      <canvas ref={canvasRef} className="rounded-xl" />
      <div className="text-[11px] text-slate-500">Link expires in 7 days</div>
    </div>
  );
}

// ─── Main Booth Page ──────────────────────────────────────────────────────────
export default function BoothStationPage({
  params,
}: {
  params: { stationId: string };
}) {
  const store = useBoothStore();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [flash, setFlash] = useState(false);
  const [printerConnected, setPrinterConnected] = useState(false);
  const [activePrinterName, setActivePrinterName] = useState<string | null>(
    null,
  );
  const [manualPrintStatus, setManualPrintStatus] = useState<string | null>(
    null,
  );
  const [isManualPrinting, setIsManualPrinting] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [printBusy, setPrintBusy] = useState(false);

  const handleBack = () => {
    const hasSameOriginReferrer =
      document.referrer !== "" &&
      new URL(document.referrer).origin === window.location.origin;

    if (window.history.state?.idx > 0 || hasSameOriginReferrer) {
      router.back();
      return;
    }

    router.push("/dashboard");
  };

  useEffect(() => {
    store.setStationAndEvent(
      params.stationId,
      "44444444-4444-4444-4444-444444444444",
    );

    // Check QZ Tray availability non-blockingly
    printerService
      .connect()
      .then((ok) => {
        setPrinterConnected(ok);
        if (ok) {
          const stored = printerService.getStoredPrinter();
          if (stored) {
            setActivePrinterName(stored);
          } else {
            printerService.getDefaultPrinter().then((def) => {
              if (def) setActivePrinterName(def);
            });
          }
        }
      })
      .catch(() => {
        setPrinterConnected(false);
      });
  }, [params.stationId]);

  useEffect(() => {
    let disposed = false;

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720, facingMode: "user" },
          audio: false,
        });

        if (disposed || !videoRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        cameraStreamRef.current = stream;
        videoRef.current.srcObject = stream;
        setCameraActive(true);
      } catch (error) {
        if (!disposed) {
          console.warn("Camera not available, using simulation mode:", error);
          setCameraActive(false);
        }
      }
    };

    void startCamera();

    return () => {
      disposed = true;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, []);

  // ── Generate a printable preview instead of auto-printing immediately ───────
  useEffect(() => {
    if (
      store.state !== SessionState.PREVIEW ||
      store.photos.length < store.totalSlots
    ) {
      setPreviewImageUrl(null);
      return;
    }

    let active = true;
    const generatePreview = async () => {
      setPreviewLoading(true);
      try {
        const rendered = await composePrintableStrip(
          store.photos,
          store.sessionCode || "PHOTOBOOTH",
        );
        if (active) {
          setPreviewImageUrl(rendered);
        }
      } catch (error) {
        console.warn("[Booth] Preview generation failed:", error);
      } finally {
        if (active) {
          setPreviewLoading(false);
        }
      }
    };

    generatePreview();
    return () => {
      active = false;
    };
  }, [store.state, store.photos, store.totalSlots, store.sessionCode]);

  const initCamera = async () => {
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720, facingMode: "user" },
          audio: false,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraActive(true);
        }
      }
    } catch (e) {
      console.warn("Camera not available, using simulation mode:", e);
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
    }
  };

  const handleStartSession = () => {
    const randomCode = `GLA-${Math.floor(1000 + Math.random() * 9000)}`;
    store.startSession(`sess_${Date.now()}`, randomCode);
  };

  const triggerPhotoCountdown = useCallback(() => {
    if (store.isCountingDown) return;
    store.setIsCountingDown(true);
    let count = 3;
    store.setCountdown(count);

    const interval = setInterval(() => {
      count--;
      if (count > 0) {
        store.setCountdown(count);
      } else {
        clearInterval(interval);
        store.setIsCountingDown(false);
        // Flash animation
        setFlash(true);
        setTimeout(() => setFlash(false), 300);
        captureSlot();
      }
    }, 1000);
  }, [store]);

  const captureSlot = useCallback(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      if (videoRef.current && cameraActive) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      } else {
        const colors = [
          "#4f46e5,#7c3aed",
          "#0ea5e9,#6366f1",
          "#10b981,#0ea5e9",
        ];
        const [c1, c2] =
          colors[store.activeSlotIndex % colors.length].split(",");
        const gradient = ctx.createLinearGradient(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        gradient.addColorStop(0, c1);
        gradient.addColorStop(1, c2);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.font = "bold 72px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          `📷 Photo #${store.activeSlotIndex + 1}`,
          canvas.width / 2,
          canvas.height / 2 - 20,
        );
        ctx.font = "28px Inter, sans-serif";
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.fillText(
          new Date().toLocaleTimeString(),
          canvas.width / 2,
          canvas.height / 2 + 40,
        );
      }
    }
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    store.addPhoto(store.activeSlotIndex, dataUrl);
  }, [store, cameraActive]);

  const handleRetakeFromPreview = useCallback(() => {
    setPreviewImageUrl(null);
    setPreviewLoading(false);
    setPrintBusy(false);

    if (store.photos.length > 0) {
      store.retakeSlot(store.totalSlots - 1);
      return;
    }

    store.resetBooth();
  }, [store]);

  const handleProcessAndPrint = useCallback(async () => {
    store.setProcessing();

    try {
      const mockToken = `gal_${Math.random().toString(36).substring(2, 14)}`;
      const galleryUrl = `${window.location.origin}/gallery/${mockToken}`;
      let qrDataUrl: string | undefined;

      try {
        qrDataUrl = await QRCode.toDataURL(galleryUrl, {
          width: 250,
          margin: 1,
        });
      } catch {
        // Continue even if QR fails
      }

      // Compose high-resolution printable 4x6 photo strip
      const stripDataUrl = await composePrintableStrip(
        store.photos,
        store.sessionCode || "PHOTOBOOTH",
        qrDataUrl,
      );

      store.setPrinting(stripDataUrl, mockToken);

      // If QZ Tray is active, send actual physical print job to selected printer
      if (printerService.isConnected()) {
        const targetPrinter =
          activePrinterName ||
          printerService.getStoredPrinter() ||
          (await printerService.getDefaultPrinter());

        if (targetPrinter) {
          try {
            await printerService.printImage(targetPrinter, stripDataUrl, {
              copies: 1,
              jobName: `Booth-${store.sessionCode || "Photobooth"}`,
            });
          } catch (printErr) {
            console.warn("[Booth] QZ Tray print job warning:", printErr);
          }
        }
      }

      // Mark session complete after physical spool
      setTimeout(() => {
        store.completeSession();
      }, 2500);
    } catch (err) {
      console.warn("[Booth] Print processing error fallback:", err);
      const fallbackUrl = store.photos[0]?.dataUrl || "";
      store.setPrinting(
        fallbackUrl,
        `gal_${Math.random().toString(36).substring(2, 14)}`,
      );
      setTimeout(() => {
        store.completeSession();
      }, 2000);
    }
  }, [store, activePrinterName]);

  const handlePrintFromPreview = useCallback(async () => {
    if (printBusy || !store.photos.length) return;

    setPrintBusy(true);
    try {
      await handleProcessAndPrint();
    } finally {
      setPrintBusy(false);
    }
  }, [handleProcessAndPrint, printBusy, store.photos.length]);

  const handleManualReprint = async () => {
    if (!store.finalCompositeUrl) return;
    setIsManualPrinting(true);
    setManualPrintStatus("Menghubungkan ke printer...");
    try {
      if (!printerService.isConnected()) {
        const ok = await printerService.connect();
        if (!ok) {
          setManualPrintStatus("QZ Tray tidak aktif di komputer ini.");
          setIsManualPrinting(false);
          return;
        }
      }
      const targetPrinter =
        activePrinterName ||
        printerService.getStoredPrinter() ||
        (await printerService.getDefaultPrinter());

      if (!targetPrinter) {
        setManualPrintStatus("Belum ada printer yang dipilih.");
        setIsManualPrinting(false);
        return;
      }

      setManualPrintStatus(`Mengirim ke printer "${targetPrinter}"...`);
      const res = await printerService.printImage(
        targetPrinter,
        store.finalCompositeUrl,
        {
          copies: 1,
          jobName: `Reprint-${store.sessionCode || "Photobooth"}`,
        },
      );

      setManualPrintStatus(
        res.success ? "Foto berhasil dicetak!" : res.message || "Cetak gagal.",
      );
    } catch (e: any) {
      setManualPrintStatus(`Cetak gagal: ${e?.message || e}`);
    } finally {
      setIsManualPrinting(false);
    }
  };

  const isShooting =
    store.state === SessionState.READY || store.state === SessionState.SHOOTING;
  const isCompleted = store.state === SessionState.COMPLETED;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="h-16 px-6 bg-slate-900/80 border-b border-slate-800/80 flex items-center justify-between backdrop-blur shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400/50" />
          <span className="font-bold text-white tracking-wide uppercase">
            {params.stationId.replace(/-/g, " ")}
          </span>
          {store.sessionCode && (
            <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-400 rounded-md border border-slate-700 font-mono">
              {store.sessionCode}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span>
            Camera:{" "}
            <strong
              className={cameraActive ? "text-emerald-400" : "text-yellow-400"}
            >
              {cameraActive ? "WebRTC Live" : "Simulated"}
            </strong>
          </span>
          <span>
            Printer:{" "}
            <strong className="text-emerald-400">
              {printerConnected && activePrinterName
                ? `${activePrinterName} (QZ Tray)`
                : "DNP DS620 Ready"}
            </strong>
          </span>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex overflow-hidden p-6 gap-6">
        {/* Left: Camera / State Overlay */}
        <div className="flex-1 relative bg-slate-900/60 rounded-3xl border border-slate-800 overflow-hidden flex items-center justify-center shadow-2xl">
          {/* Camera feed */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
          />

          {/* Flash overlay */}
          {flash && (
            <div className="absolute inset-0 bg-white z-50 pointer-events-none animate-flash" />
          )}

          {/* Simulated camera placeholder */}
          {!cameraActive &&
            !isCompleted &&
            store.state !== SessionState.PROCESSING &&
            store.state !== SessionState.PRINTING && (
              <div className="text-center p-8">
                <div className="w-24 h-24 mx-auto rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-500 mb-4">
                  <svg
                    className="w-12 h-12"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                      d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                      d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </div>
                <p className="text-slate-400 text-sm">
                  Camera stream via hardware agent
                </p>
              </div>
            )}

          {/* Countdown overlay */}
          {store.isCountingDown && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-20">
              <div
                className="text-[160px] font-black text-white drop-shadow-2xl"
                style={{ animation: "ping 1s cubic-bezier(0,0,0.2,1)" }}
              >
                {store.countdown}
              </div>
            </div>
          )}

          {/* Preview overlay before print */}
          {store.state === SessionState.PREVIEW && (
            <div className="absolute inset-0 z-30 flex flex-col overflow-y-auto overscroll-contain bg-slate-950/75 p-3 backdrop-blur-md sm:p-4">
              <div className="animate-[previewIn_0.28s_ease-out] relative my-auto w-full max-w-4xl shrink-0 self-center overflow-hidden rounded-[26px] border border-slate-700/80 bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.18),_transparent_38%),linear-gradient(180deg,rgba(15,23,42,0.96),rgba(2,6,23,0.98))] p-3 shadow-[0_32px_90px_rgba(15,23,42,0.85),0_0_0_1px_rgba(148,163,184,0.12)] sm:p-6">
                <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/80 to-transparent" />
                <div className="absolute inset-x-6 bottom-0 h-px bg-gradient-to-r from-transparent via-slate-600/70 to-transparent" />

                <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
                  <button
                    type="button"
                    onClick={handleRetakeFromPreview}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Kembali
                  </button>

                  <div className="flex items-center gap-3 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(74,222,128,0.9)]" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-indigo-200">
                      Print Preview
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
                  <div className="relative overflow-hidden rounded-[22px] border border-slate-700/80 bg-slate-950/70 p-2.5 shadow-inner shadow-indigo-500/10 sm:p-3">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.15),_transparent_30%)]" />

                    {previewLoading ? (
                      <div className="relative flex min-h-[280px] items-center justify-center text-slate-300 sm:min-h-[380px]">
                        <div className="flex flex-col items-center gap-3">
                          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500/30 border-t-indigo-400" />
                          <span className="text-sm font-medium tracking-[0.18em] text-slate-300 uppercase">
                            Preparing preview
                          </span>
                        </div>
                      </div>
                    ) : previewImageUrl ? (
                      <div className="relative rounded-[18px] border border-indigo-500/30 bg-slate-950 p-2">
                        <img
                          src={previewImageUrl}
                          alt="Preview hasil cetak"
                          className="mx-auto max-h-[52vh] w-full rounded-[14px] object-contain shadow-[0_12px_36px_rgba(2,6,23,0.65)] sm:max-h-[62vh]"
                        />
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-4 rounded-[22px] border border-slate-700/80 bg-slate-900/60 p-4 sm:p-5">
                    <div className="space-y-2">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400">
                        Ready to print
                      </p>
                      <h3 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                        Final strip preview
                      </h3>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                      <div className="rounded-2xl border border-slate-700 bg-slate-950/70 p-3">
                        <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">
                          Format
                        </div>
                        <div className="mt-2 text-lg font-bold text-white">
                          4×6
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-700 bg-slate-950/70 p-3">
                        <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">
                          Shots
                        </div>
                        <div className="mt-2 text-lg font-bold text-white">
                          3 photo
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-700 bg-slate-950/70 p-3">
                        <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">
                          Status
                        </div>
                        <div className="mt-2 text-lg font-bold text-emerald-400">
                          Ready
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-700 bg-slate-950/70 p-4 text-sm leading-relaxed text-slate-300">
                      Pastikan hasil cetak sesuai dengan template, komposisi,
                      dan ukuran kertas yang dipilih. Anda masih dapat mengulang
                      foto jika perlu sebelum mengirim pekerjaan ke printer.
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={handleRetakeFromPreview}
                        className="rounded-2xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-700"
                      >
                        Kembali / Retake
                      </button>
                      <button
                        type="button"
                        onClick={handlePrintFromPreview}
                        disabled={printBusy || previewLoading}
                        className="rounded-2xl bg-gradient-to-r from-indigo-500 to-sky-500 px-4 py-3 text-sm font-bold text-white shadow-[0_12px_30px_rgba(99,102,241,0.35)] transition hover:from-indigo-600 hover:to-sky-600 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {printBusy ? "Mencetak..." : "Cetak Foto"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Processing overlay */}
          {store.state === SessionState.PROCESSING && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center gap-4 z-30">
              <div className="w-16 h-16 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
              <div className="text-white font-bold text-lg">
                Rendering Strip & Generating Gallery Token...
              </div>
              <div className="text-slate-400 text-sm">
                Compositing 4×6 dye-sub template
              </div>
            </div>
          )}

          {/* Printing overlay */}
          {store.state === SessionState.PRINTING && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center gap-4 z-30">
              <div className="w-16 h-16 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
              <div className="text-white font-bold text-lg">
                Spooling Print Job to {activePrinterName || "DNP DS620"}...
              </div>
              <div className="text-slate-400 text-sm">
                Physical dye-sublimation print in progress
              </div>
            </div>
          )}

          {/* Completed overlay */}
          {isCompleted && (
            <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-8 z-30 gap-6 text-center">
              <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <svg
                  className="w-10 h-10"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <div>
                <h2 className="text-3xl font-extrabold text-white">
                  Photos Printed & Ready!
                </h2>
                <p className="text-slate-400 text-sm mt-2">
                  Collect your 4×6 print strip from the tray.
                </p>
              </div>
              {store.galleryToken && (
                <QRCodeDisplay token={store.galleryToken} />
              )}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  onClick={store.resetBooth}
                  className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl font-bold text-white shadow-xl shadow-indigo-600/30 transition-all active:scale-95"
                >
                  Start New Session
                </button>

                <button
                  onClick={handleManualReprint}
                  disabled={isManualPrinting}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-2xl font-semibold text-slate-200 transition-all active:scale-95 disabled:opacity-50"
                >
                  <Printer className="w-4 h-4 text-emerald-400" />
                  {isManualPrinting ? "Mencetak..." : "Cetak Ulang (QZ Tray)"}
                </button>
              </div>

              {manualPrintStatus && (
                <div className="text-xs text-indigo-300 bg-slate-900/80 px-4 py-2 rounded-xl border border-slate-800">
                  {manualPrintStatus}
                </div>
              )}
            </div>
          )}

          {/* IDLE: before session starts */}
          {store.state === SessionState.CREATED && (
            <div className="absolute bottom-6 left-0 right-0 flex justify-center z-10">
              <div className="text-slate-600 text-sm animate-pulse">
                Press Start Booth Session →
              </div>
            </div>
          )}
        </div>

        {/* Right: Strip + Controls */}
        <div className="w-96 flex flex-col gap-4">
          <div className="flex-1 bg-slate-900/60 rounded-3xl border border-slate-800 p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-white text-sm uppercase tracking-wider">
                  Photo Strip Preview
                </h3>
                <span className="text-xs text-slate-400 font-mono">
                  {store.photos.length} / {store.totalSlots}
                </span>
              </div>

              <div className="space-y-3">
                {[0, 1, 2].map((slot) => {
                  const captured = store.photos.find(
                    (p) => p.slotIndex === slot,
                  );
                  const isCurrent =
                    store.activeSlotIndex === slot && isShooting;

                  return (
                    <div
                      key={slot}
                      className={`h-28 rounded-2xl border-2 flex items-center justify-center overflow-hidden transition-all duration-200 ${
                        captured
                          ? "border-emerald-500/60 bg-slate-800 shadow-inner"
                          : isCurrent
                            ? "border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/10"
                            : "border-slate-800 bg-slate-950/40 border-dashed"
                      }`}
                    >
                      {captured ? (
                        <img
                          src={captured.dataUrl}
                          alt={`Slot ${slot + 1}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center">
                          {isCurrent ? (
                            <div className="text-xs font-semibold text-indigo-400 animate-pulse">
                              ● NEXT
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-slate-600">
                              Photo #{slot + 1}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="pt-5 border-t border-slate-800/80 space-y-3">
              {store.state === SessionState.CREATED && (
                <button
                  onClick={handleStartSession}
                  className="w-full py-4 bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 rounded-2xl font-extrabold text-white shadow-xl shadow-indigo-500/25 transition text-lg active:scale-95"
                >
                  Start Booth Session
                </button>
              )}

              {isShooting && (
                <button
                  onClick={triggerPhotoCountdown}
                  disabled={store.isCountingDown}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl font-extrabold text-white shadow-xl shadow-emerald-600/25 transition text-lg active:scale-95"
                >
                  {store.isCountingDown
                    ? `Get Ready... ${store.countdown}`
                    : `📷 Take Photo #${store.activeSlotIndex + 1}`}
                </button>
              )}

              {store.state === SessionState.PREVIEW && (
                <div className="text-center py-3 text-sm text-indigo-400 font-semibold animate-pulse">
                  All photos captured — auto-processing...
                </div>
              )}

              {store.state === SessionState.PROCESSING && (
                <div className="text-center py-3 text-sm text-indigo-400 font-semibold animate-pulse">
                  ⏳ Rendering template & generating secure token...
                </div>
              )}

              {store.state === SessionState.PRINTING && (
                <div className="text-center py-3 text-sm text-emerald-400 font-semibold animate-pulse">
                  🖨️ Spooling dye-sub physical print job...
                </div>
              )}

              {isCompleted && (
                <button
                  onClick={store.resetBooth}
                  className="w-full py-3 bg-slate-800 hover:bg-slate-700 rounded-2xl text-sm font-semibold text-slate-300 transition"
                >
                  ↩ New Session
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      <style jsx global>{`
        @keyframes flash {
          0% {
            opacity: 1;
          }
          100% {
            opacity: 0;
          }
        }

        @keyframes previewIn {
          0% {
            opacity: 0;
            transform: translateY(10px) scale(0.985);
            filter: blur(8px);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
          }
        }

        .animate-flash {
          animation: flash 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
