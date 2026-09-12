'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useBoothStore } from '@/stores/useBoothStore';
import { SessionState } from '@photobooth/shared';

export default function BoothStationPage({ params }: { params: { stationId: string } }) {
  const store = useBoothStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  useEffect(() => {
    store.setStationAndEvent(params.stationId, '44444444-4444-4444-4444-444444444444');
    initCamera();

    return () => {
      stopCamera();
    };
  }, [params.stationId]);

  const initCamera = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720 },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraActive(true);
        }
      }
    } catch (e) {
      console.warn('Webcam not directly accessible, fallback to simulation mode:', e);
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
    }
  };

  const handleStartSession = () => {
    const randomCode = `GLA-${Math.floor(1000 + Math.random() * 9000)}`;
    store.startSession(`sess_${Date.now()}`, randomCode);
  };

  const triggerPhotoCountdown = () => {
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
        captureSlot();
      }
    }, 1000);
  };

  const captureSlot = () => {
    // Generate snapshot or simulated canvas capture
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (videoRef.current && cameraActive) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      } else {
        // Fallback simulation gradient
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#38bdf8');
        gradient.addColorStop(1, '#818cf8');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 48px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Photo #${store.activeSlotIndex + 1}`, canvas.width / 2, canvas.height / 2);
      }
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    store.addPhoto(store.activeSlotIndex, dataUrl);
  };

  const handleProcessAndPrint = async () => {
    store.setProcessing();

    // Simulate compositing & token creation
    setTimeout(() => {
      const mockToken = `gal_${Math.random().toString(36).substring(2, 12)}`;
      const mockFinalUrl = store.photos[0]?.dataUrl || '';
      store.setPrinting(mockFinalUrl, mockToken);

      // Transition to completed
      setTimeout(() => {
        store.completeSession();
      }, 3000);
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Booth Header */}
      <header className="h-16 px-6 bg-slate-900/80 border-b border-slate-800/80 flex items-center justify-between backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-bold text-white tracking-wide">STATION ALPHA</span>
          <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-400 rounded-md border border-slate-700">
            {store.sessionCode || 'READY'}
          </span>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span>Camera: <strong className="text-emerald-400">{cameraActive ? 'WebRTC Live' : 'Simulated'}</strong></span>
          <span>Printer: <strong className="text-emerald-400">DNP DS620 Ready</strong></span>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="flex-1 flex overflow-hidden p-6 gap-6">
        {/* Left: Camera / Countdown Stage */}
        <div className="flex-1 relative bg-slate-900/60 rounded-3xl border border-slate-800 overflow-hidden flex items-center justify-center shadow-2xl">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {!cameraActive && (
            <div className="text-center p-8">
              <div className="w-20 h-20 mx-auto rounded-full bg-slate-800 flex items-center justify-center text-slate-500 mb-4">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-slate-400">Camera stream active in hardware pipeline</p>
            </div>
          )}

          {/* Countdown Overlay */}
          {store.isCountingDown && (
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-20">
              <div className="text-9xl font-black text-white animate-ping">
                {store.countdown}
              </div>
            </div>
          )}

          {/* Completed Summary Overlay */}
          {store.state === SessionState.COMPLETED && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-8 z-30 space-y-6 text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h2 className="text-3xl font-extrabold text-white">Photos Printed & Ready!</h2>
                <p className="text-slate-400 text-sm mt-1">Please collect your 4x6 print strip from the tray.</p>
              </div>
              {store.galleryToken && (
                <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col items-center">
                  <div className="text-xs text-indigo-400 font-mono mb-2">SCAN TO DOWNLOAD DIGITAL GALLERY</div>
                  <div className="w-48 h-48 bg-white p-2 rounded-xl flex items-center justify-center text-slate-900 font-bold text-xs text-center">
                    [QR Code for /gallery/{store.galleryToken}]
                  </div>
                  <div className="text-[11px] text-slate-500 mt-2">Link expires in 7 days</div>
                </div>
              )}
              <button
                onClick={store.resetBooth}
                className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl font-bold text-white shadow-xl shadow-indigo-600/30 transition"
              >
                Start New Session
              </button>
            </div>
          )}
        </div>

        {/* Right: Slot Strip & Control Bar */}
        <div className="w-96 flex flex-col gap-4">
          <div className="flex-1 bg-slate-900/60 rounded-3xl border border-slate-800 p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-white text-sm uppercase tracking-wider">Photo Strip Preview</h3>
                <span className="text-xs text-slate-400">{store.photos.length} / {store.totalSlots}</span>
              </div>

              {/* Strip Slots */}
              <div className="space-y-3">
                {[0, 1, 2].map((slot) => {
                  const captured = store.photos.find((p) => p.slotIndex === slot);
                  const isCurrent = store.activeSlotIndex === slot && store.state !== SessionState.COMPLETED;

                  return (
                    <div
                      key={slot}
                      className={`h-28 rounded-2xl border-2 flex items-center justify-center overflow-hidden transition ${
                        captured
                          ? 'border-emerald-500/50 bg-slate-800'
                          : isCurrent
                          ? 'border-indigo-500 bg-indigo-500/10'
                          : 'border-slate-800 bg-slate-950/40 border-dashed'
                      }`}
                    >
                      {captured ? (
                        <img src={captured.dataUrl} alt={`Slot ${slot + 1}`} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">Photo #{slot + 1}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="pt-6 border-t border-slate-800/80 space-y-3">
              {store.state === SessionState.CREATED && (
                <button
                  onClick={handleStartSession}
                  className="w-full py-4 bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 rounded-2xl font-extrabold text-white shadow-xl shadow-indigo-500/25 transition text-lg"
                >
                  Start Booth Session
                </button>
              )}

              {(store.state === SessionState.READY || store.state === SessionState.SHOOTING) && (
                <button
                  onClick={triggerPhotoCountdown}
                  disabled={store.isCountingDown}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-2xl font-extrabold text-white shadow-xl shadow-emerald-600/25 transition text-lg"
                >
                  {store.isCountingDown ? 'Get Ready...' : `Take Photo #${store.activeSlotIndex + 1}`}
                </button>
              )}

              {store.state === SessionState.PREVIEW && (
                <div className="space-y-2">
                  <button
                    onClick={handleProcessAndPrint}
                    className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 rounded-2xl font-extrabold text-white shadow-xl shadow-emerald-500/25 transition text-lg"
                  >
                    Confirm & Print Strip
                  </button>
                  <button
                    onClick={() => store.retakeSlot(0)}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 rounded-xl transition"
                  >
                    Retake Photos
                  </button>
                </div>
              )}

              {store.state === SessionState.PROCESSING && (
                <div className="text-center py-4 text-sm text-indigo-400 font-semibold animate-pulse">
                  Rendering template & generating secure token...
                </div>
              )}

              {store.state === SessionState.PRINTING && (
                <div className="text-center py-4 text-sm text-emerald-400 font-semibold animate-pulse">
                  Spooling dye-sub physical print job...
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
