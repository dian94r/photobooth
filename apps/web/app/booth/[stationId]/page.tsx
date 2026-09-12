'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import QRCode from 'qrcode';
import { useBoothStore } from '@/stores/useBoothStore';
import { SessionState } from '@photobooth/shared';

// ─── QR Code Component ────────────────────────────────────────────────────────
function QRCodeDisplay({ token }: { token: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryUrl = `${window.location.origin}/gallery/${token}`;

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, galleryUrl, {
        width: 192,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
    }
  }, [galleryUrl]);

  return (
    <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col items-center gap-2">
      <div className="text-xs text-indigo-400 font-mono tracking-widest">SCAN TO DOWNLOAD DIGITAL GALLERY</div>
      <canvas ref={canvasRef} className="rounded-xl" />
      <div className="text-[11px] text-slate-500">Link expires in 7 days</div>
    </div>
  );
}

// ─── Main Booth Page ──────────────────────────────────────────────────────────
export default function BoothStationPage({ params }: { params: { stationId: string } }) {
  const store = useBoothStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    store.setStationAndEvent(params.stationId, '44444444-4444-4444-4444-444444444444');
    initCamera();
    return () => { stopCamera(); };
  }, [params.stationId]);

  // ── Auto-trigger print flow once all 3 photos are captured ──────────────────
  useEffect(() => {
    if (store.state === SessionState.PREVIEW && store.photos.length >= store.totalSlots) {
      // Small delay so user sees "Preview" state before auto-processing
      const timer = setTimeout(() => {
        handleProcessAndPrint();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [store.state, store.photos.length]);

  const initCamera = async () => {
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720, facingMode: 'user' },
          audio: false,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraActive(true);
        }
      }
    } catch (e) {
      console.warn('Camera not available, using simulation mode:', e);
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
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (videoRef.current && cameraActive) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      } else {
        const colors = ['#4f46e5,#7c3aed', '#0ea5e9,#6366f1', '#10b981,#0ea5e9'];
        const [c1, c2] = colors[store.activeSlotIndex % colors.length].split(',');
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, c1);
        gradient.addColorStop(1, c2);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = 'bold 72px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`📷 Photo #${store.activeSlotIndex + 1}`, canvas.width / 2, canvas.height / 2 - 20);
        ctx.font = '28px Inter, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillText(new Date().toLocaleTimeString(), canvas.width / 2, canvas.height / 2 + 40);
      }
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    store.addPhoto(store.activeSlotIndex, dataUrl);
  }, [store, cameraActive]);

  const handleProcessAndPrint = useCallback(async () => {
    store.setProcessing();

    // Simulate compositing & secure token generation (2s)
    setTimeout(() => {
      const mockToken = `gal_${Math.random().toString(36).substring(2, 14)}`;
      const compositeUrl = store.photos[0]?.dataUrl || '';
      store.setPrinting(compositeUrl, mockToken);

      // Simulate physical print spool (2.5s), then mark completed
      setTimeout(() => {
        store.completeSession();
      }, 2500);
    }, 2000);
  }, [store]);

  const isShooting = store.state === SessionState.READY || store.state === SessionState.SHOOTING;
  const isCompleted = store.state === SessionState.COMPLETED;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="h-16 px-6 bg-slate-900/80 border-b border-slate-800/80 flex items-center justify-between backdrop-blur shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400/50" />
          <span className="font-bold text-white tracking-wide uppercase">{params.stationId.replace(/-/g, ' ')}</span>
          {store.sessionCode && (
            <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-400 rounded-md border border-slate-700 font-mono">
              {store.sessionCode}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span>Camera: <strong className={cameraActive ? 'text-emerald-400' : 'text-yellow-400'}>{cameraActive ? 'WebRTC Live' : 'Simulated'}</strong></span>
          <span>Printer: <strong className="text-emerald-400">DNP DS620 Ready</strong></span>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex overflow-hidden p-6 gap-6">
        {/* Left: Camera / State Overlay */}
        <div className="flex-1 relative bg-slate-900/60 rounded-3xl border border-slate-800 overflow-hidden flex items-center justify-center shadow-2xl">

          {/* Camera feed */}
          <video
            ref={videoRef}
            autoPlay playsInline muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {/* Flash overlay */}
          {flash && <div className="absolute inset-0 bg-white z-50 pointer-events-none animate-flash" />}

          {/* Simulated camera placeholder */}
          {!cameraActive && !isCompleted && store.state !== SessionState.PROCESSING && store.state !== SessionState.PRINTING && (
            <div className="text-center p-8">
              <div className="w-24 h-24 mx-auto rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-500 mb-4">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <p className="text-slate-400 text-sm">Camera stream via hardware agent</p>
            </div>
          )}

          {/* Countdown overlay */}
          {store.isCountingDown && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-20">
              <div className="text-[160px] font-black text-white drop-shadow-2xl" style={{ animation: 'ping 1s cubic-bezier(0,0,0.2,1)' }}>
                {store.countdown}
              </div>
            </div>
          )}

          {/* Processing overlay */}
          {store.state === SessionState.PROCESSING && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center gap-4 z-30">
              <div className="w-16 h-16 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
              <div className="text-white font-bold text-lg">Rendering Strip & Generating Gallery Token...</div>
              <div className="text-slate-400 text-sm">Compositing 4×6 dye-sub template</div>
            </div>
          )}

          {/* Printing overlay */}
          {store.state === SessionState.PRINTING && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center gap-4 z-30">
              <div className="w-16 h-16 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
              <div className="text-white font-bold text-lg">Spooling Print Job to DNP DS620...</div>
              <div className="text-slate-400 text-sm">Physical dye-sublimation print in progress</div>
            </div>
          )}

          {/* Completed overlay */}
          {isCompleted && (
            <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-8 z-30 gap-6 text-center">
              <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h2 className="text-3xl font-extrabold text-white">Photos Printed & Ready!</h2>
                <p className="text-slate-400 text-sm mt-2">Collect your 4×6 print strip from the tray.</p>
              </div>
              {store.galleryToken && <QRCodeDisplay token={store.galleryToken} />}
              <button
                onClick={store.resetBooth}
                className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl font-bold text-white shadow-xl shadow-indigo-600/30 transition-all active:scale-95"
              >
                Start New Session
              </button>
            </div>
          )}

          {/* IDLE: before session starts */}
          {store.state === SessionState.CREATED && (
            <div className="absolute bottom-6 left-0 right-0 flex justify-center z-10">
              <div className="text-slate-600 text-sm animate-pulse">Press Start Booth Session →</div>
            </div>
          )}
        </div>

        {/* Right: Strip + Controls */}
        <div className="w-96 flex flex-col gap-4">
          <div className="flex-1 bg-slate-900/60 rounded-3xl border border-slate-800 p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-white text-sm uppercase tracking-wider">Photo Strip Preview</h3>
                <span className="text-xs text-slate-400 font-mono">{store.photos.length} / {store.totalSlots}</span>
              </div>

              <div className="space-y-3">
                {[0, 1, 2].map((slot) => {
                  const captured = store.photos.find((p) => p.slotIndex === slot);
                  const isCurrent = store.activeSlotIndex === slot && isShooting;

                  return (
                    <div
                      key={slot}
                      className={`h-28 rounded-2xl border-2 flex items-center justify-center overflow-hidden transition-all duration-200 ${
                        captured
                          ? 'border-emerald-500/60 bg-slate-800 shadow-inner'
                          : isCurrent
                          ? 'border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/10'
                          : 'border-slate-800 bg-slate-950/40 border-dashed'
                      }`}
                    >
                      {captured ? (
                        <img src={captured.dataUrl} alt={`Slot ${slot + 1}`} className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-center">
                          {isCurrent ? (
                            <div className="text-xs font-semibold text-indigo-400 animate-pulse">● NEXT</div>
                          ) : (
                            <span className="text-xs font-semibold text-slate-600">Photo #{slot + 1}</span>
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
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        .animate-flash {
          animation: flash 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
