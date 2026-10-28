"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import type { Database } from "@photobooth/database";
import { SessionState } from "@photobooth/shared";
import { useBoothStore } from "@/stores/useBoothStore";
import { printerService } from "@/lib/printer/printer-service";
import { composePrintableStrip } from "@/lib/printer/strip-composer";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

type Session = Database["public"]["Tables"]["sessions"]["Row"];
type Station = Database["public"]["Tables"]["stations"]["Row"];
type Photo = Database["public"]["Tables"]["photos"]["Row"];
type Detail = {
  session: Session;
  photos: (Photo & { signed_url: string | null })[];
  printJobs: { id: string; status: string }[];
  token: { token: string; expires_at: string; is_revoked: boolean } | null;
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data as T;
}

function json(method: string, body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function asDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read captured photo"));
    reader.readAsDataURL(blob);
  });
}

function QRCodeDisplay({ token }: { token: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvasRef.current) {
      void QRCode.toCanvas(canvasRef.current, `${window.location.origin}/gallery/${token}`, {
        width: 192, margin: 2, color: { dark: "#0f172a", light: "#ffffff" },
      }).catch(() => undefined);
    }
  }, [token]);
  return (
    <div className="p-4 bg-surface border border-border rounded-2xl flex flex-col items-center gap-2">
      <div className="text-xs text-primary text-center">Pindai QR untuk mengunduh foto</div>
      <canvas ref={canvasRef} role="img" aria-label="Kode QR galeri foto" className="max-w-full rounded-xl" />
    </div>
  );
}

export default function BoothStationPage({ params }: { params: { stationId: string } }) {
  const store = useBoothStore();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const [station, setStation] = useState<Station | null>(null);
  const [eventName, setEventName] = useState("");
  const [eventActive, setEventActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [printerConnected, setPrinterConnected] = useState(false);
  const [activePrinterName, setActivePrinterName] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [finalPhotoId, setFinalPhotoId] = useState<string | null>(null);
  const [printJobId, setPrintJobId] = useState<string | null>(null);
  const [dispatchMessage, setDispatchMessage] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [galleryExpiresAt, setGalleryExpiresAt] = useState<string | null>(null);

  const sessionKey = `booth-session:${params.stationId}`;

  function applySession(session: Session) {
    useBoothStore.setState({
      sessionId: session.id, sessionCode: session.session_code,
      state: session.status as SessionState, totalSlots: session.total_photos,
    });
  }

  async function restoreSession(id: string) {
    const detail = await request<Detail>(`/api/sessions/${id}`);
    if (detail.session.station_id !== params.stationId) throw new Error("Session belongs to another station");
    const captures = await Promise.all(detail.photos.filter(photo => photo.asset_type === "ORIGINAL").map(async photo => {
      if (!photo.signed_url) throw new Error("Persisted photo is unavailable");
      const response = await fetch(photo.signed_url);
      if (!response.ok) throw new Error("Unable to load persisted photo");
      return { slotIndex: photo.slot_index, dataUrl: await asDataUrl(await response.blob()), confirmed: true };
    }));
    if (!mountedRef.current) return;
    applySession(detail.session);
    useBoothStore.setState({
      photos: captures, activeSlotIndex: Array.from({ length: detail.session.total_photos }, (_, slot) => slot).find(slot => !captures.some(photo => photo.slotIndex === slot)) ?? detail.session.total_photos,
      galleryToken: detail.token && !detail.token.is_revoked && Date.parse(detail.token.expires_at) > Date.now() ? detail.token.token : null,
    });
    setGalleryExpiresAt(detail.token?.expires_at ?? null);
    const final = detail.photos.find(photo => photo.asset_type === "FINAL");
    setFinalPhotoId(final?.id ?? null);
    setPreviewImageUrl(final?.signed_url ?? null);
    const job = detail.printJobs[0];
    setPrintJobId(job?.id ?? null);
    setDispatchMessage(job ? `Print job ${job.status}. Physical dispatch/completion has not been verified by this booth.` : null);
  }

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    useBoothStore.getState().resetBooth();
    setLoading(true);
    setLoaded(false);
    setError(null);
    setStation(null);
    setEventActive(false);
    setFinalPhotoId(null);
    setPrintJobId(null);
    setDispatchMessage(null);
    setGalleryError(null);
    setGalleryExpiresAt(null);
    async function load() {
      try {
        const { station: current } = await request<{ station: Station }>(`/api/stations/${params.stationId}`);
        const { event } = await request<{ event: { name: string; is_active: boolean } }>(`/api/events/${current.event_id}`);
        if (!active) return;
        setStation(current);
        setEventName(event.name);
        setEventActive(event.is_active);
        useBoothStore.getState().setStationAndEvent(current.id, current.event_id);
        const saved = sessionStorage.getItem(sessionKey);
        if (saved) await restoreSession(saved);
        if (active) setLoaded(true);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load booth");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    // QZ remains available for configuration; cloud jobs are not dispatched here.
    void printerService.connect().then(async connected => {
      const name = connected ? printerService.getStoredPrinter() || await printerService.getDefaultPrinter() : null;
      if (active) { setPrinterConnected(connected); setActivePrinterName(name); }
    }).catch(() => { if (active) setPrinterConnected(false); });
    return () => {
      active = false;
      mountedRef.current = false;
      if (countdownRef.current) clearInterval(countdownRef.current);
      useBoothStore.getState().setIsCountingDown(false);
    };
    // Station changes reset the local cache and restore the persisted session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.stationId]);

  useEffect(() => {
    let active = true;
    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera requires a supported browser and a secure connection");
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: "user" }, audio: false });
        if (!active || !videoRef.current) { stream.getTracks().forEach(track => track.stop()); return; }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        stream.getVideoTracks().forEach(track => {
          track.onended = () => { if (active) { setCameraActive(false); setCameraError("Camera disconnected. Reconnect it and reload the booth."); } };
        });
      } catch (cause) {
        if (active) { setCameraActive(false); setCameraError(cause instanceof Error ? cause.message : "Camera unavailable"); }
      }
    }
    void startCamera();
    return () => { active = false; streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null; };
  }, []);

  useEffect(() => {
    if (store.state !== SessionState.PREVIEW || store.photos.length !== store.totalSlots) return;
    if (finalPhotoId) return;
    let active = true;
    setPreviewLoading(true);
    void composePrintableStrip(store.photos, store.sessionCode || "").then(image => {
      if (active) setPreviewImageUrl(image);
    }).catch(() => { if (active) setError("Unable to render the strip. Captured originals remain saved."); })
      .finally(() => { if (active) setPreviewLoading(false); });
    return () => { active = false; };
  }, [store.state, store.photos, store.totalSlots, store.sessionCode, finalPhotoId]);

  useEffect(() => {
    if (!galleryExpiresAt || !store.galleryToken) return;
    let timer: ReturnType<typeof setTimeout>;
    function checkExpiry() {
      const remaining = Date.parse(galleryExpiresAt!) - Date.now();
      if (remaining <= 0) {
        useBoothStore.setState({ galleryToken: null });
      } else {
        timer = setTimeout(checkExpiry, Math.min(remaining, 2147483647));
      }
    }
    checkExpiry();
    return () => clearTimeout(timer);
  }, [galleryExpiresAt, store.galleryToken]);

  async function transition(status: SessionState) {
    const current = useBoothStore.getState();
    if (!current.sessionId) throw new Error("No persisted session");
    const { session } = await request<{ session: Session }>(`/api/sessions/${current.sessionId}`, json("PATCH", { status, expected_status: current.state }));
    applySession(session);
  }

  async function run(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try { await action(); }
    catch (cause) {
      const message = cause instanceof Error ? cause.message : "Operation failed";
      // Recover a committed upload/transition whose response was lost, without replaying hardware work.
      const id = useBoothStore.getState().sessionId;
      if (id && mountedRef.current) {
        try { await restoreSession(id); } catch { /* Keep the last acknowledged state if recovery also fails. */ }
      }
      if (mountedRef.current) setError(message);
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }

  async function startSession() {
    if (!loaded || !station || !eventActive || !cameraActive) throw new Error("A loaded station, active event and live camera are required");
    if (!useBoothStore.getState().sessionId) {
      const { session } = await request<{ session: Session }>("/api/sessions", json("POST", { station_id: station.id, event_id: station.event_id }));
      useBoothStore.getState().startSession(session.id, session.session_code);
      applySession(session);
      sessionStorage.setItem(sessionKey, session.id);
    }
    await transition(SessionState.READY);
  }

  async function upload(dataUrl: string, assetType: "ORIGINAL" | "FINAL", slot: number, width: number, height: number) {
    const id = useBoothStore.getState().sessionId;
    if (!id) throw new Error("No persisted session");
    const blob = await (await fetch(dataUrl)).blob();
    const body = new FormData();
    body.set("file", blob, `${assetType.toLowerCase()}-${slot}.jpg`);
    body.set("asset_type", assetType);
    body.set("slot_index", String(slot));
    body.set("width", String(width));
    body.set("height", String(height));
    const { photo } = await request<{ photo: Photo & { signed_url?: string } }>(`/api/sessions/${id}/photos`, { method: "POST", body });
    return photo;
  }

  async function capture() {
    const video = videoRef.current;
    if (!cameraActive || !video || video.readyState < 2 || !video.videoWidth || !streamRef.current?.getVideoTracks().some(track => track.readyState === "live")) {
      throw new Error("A live camera frame is required. No simulated photo will be saved.");
    }
    const current = useBoothStore.getState();
    if (current.state === SessionState.READY) await transition(SessionState.SHOOTING);
    if (useBoothStore.getState().state !== SessionState.SHOOTING) throw new Error("Session is not ready to capture");
    const slot = useBoothStore.getState().activeSlotIndex;
    if (slot >= current.totalSlots) { await transition(SessionState.PREVIEW); return; }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to capture camera frame");
    context.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const photo = await upload(dataUrl, "ORIGINAL", slot, canvas.width, canvas.height);
    let persistedImage = dataUrl;
    if (photo.signed_url) {
      const response = await fetch(photo.signed_url);
      if (!response.ok) throw new Error("Unable to reload the previously saved capture");
      persistedImage = await asDataUrl(await response.blob());
    }
    useBoothStore.getState().addPhoto(slot, persistedImage);
    if (useBoothStore.getState().photos.length === current.totalSlots) await transition(SessionState.PREVIEW);
  }

  function triggerPhotoCountdown() {
    if (busyRef.current || useBoothStore.getState().isCountingDown || !cameraActive) return;
    useBoothStore.getState().setIsCountingDown(true);
    useBoothStore.getState().setCountdown(3);
    let count = 3;
    countdownRef.current = setInterval(() => {
      count -= 1;
      useBoothStore.getState().setCountdown(count);
      if (count <= 0) {
        if (countdownRef.current) clearInterval(countdownRef.current);
        countdownRef.current = null;
        useBoothStore.getState().setIsCountingDown(false);
        void run(capture);
      }
    }, 1000);
  }

  async function abandonSession() {
    await transition(SessionState.FAILED);
    sessionStorage.removeItem(sessionKey);
    useBoothStore.getState().resetBooth();
    setPreviewImageUrl(null);
    setFinalPhotoId(null);
    setPrintJobId(null);
    setDispatchMessage(null);
  }

  async function confirmAndQueue() {
    if (!station) throw new Error("Station is unavailable");
    let photoId = finalPhotoId;
    if (useBoothStore.getState().state === SessionState.PREVIEW) {
      if (!previewImageUrl || previewLoading) throw new Error("Wait for the final strip preview");
      if (!photoId) {
        const photo = await upload(previewImageUrl, "FINAL", 0, 1200, 1800);
        photoId = photo.id;
        setFinalPhotoId(photo.id);
      }
      await transition(SessionState.CONFIRMED);
    }
    const current = useBoothStore.getState();
    if (current.state !== SessionState.CONFIRMED || !photoId) throw new Error("A confirmed, persisted FINAL photo is required");
    await issueGallery();
    if (!station.printer_id) {
      setDispatchMessage("Photos saved. Assign a printer to this station and reload before requesting a print.");
      return;
    }
    const result = await request<{ print_job: { id: string }; message: string }>("/api/print-jobs", json("POST", {
      session_id: current.sessionId, photo_id: photoId, station_id: station.id,
      printer_id: station.printer_id, copies: 1, idempotency_key: `booth:${current.sessionId}:initial-print`,
    }));
    setPrintJobId(result.print_job.id);
    setDispatchMessage(result.message);
    // Only display a gallery token actually persisted by the backend, if one exists.
    try { await restoreSession(current.sessionId!); } catch { /* Queue acceptance is known even if the subsequent read fails. */ }
  }

  async function issueGallery() {
    const current = useBoothStore.getState();
    if (!current.sessionId) return;
    setGalleryError(null);
    try {
      const token = await request<{ token: string; expires_at: string }>("/api/galleries", json("POST", { session_id: current.sessionId }));
      if (useBoothStore.getState().sessionId !== current.sessionId) return;
      useBoothStore.setState({ galleryToken: token.token });
      setGalleryExpiresAt(token.expires_at);
    } catch (cause) {
      setGalleryError(cause instanceof Error ? cause.message : "Gallery link unavailable. Photos remain saved.");
    }
  }

  function resetForNextSession() {
    sessionStorage.removeItem(sessionKey);
    useBoothStore.getState().resetBooth();
    setFinalPhotoId(null);
    setPrintJobId(null);
    setDispatchMessage(null);
    setGalleryError(null);
    setGalleryExpiresAt(null);
    setPreviewImageUrl(null);
    setError(null);
  }

  const isShooting = store.state === SessionState.READY || store.state === SessionState.SHOOTING;
  const isConfirmed = store.state === SessionState.CONFIRMED;
  const preHardware = [SessionState.CREATED, SessionState.READY, SessionState.SHOOTING, SessionState.PREVIEW].includes(store.state);
  const stateLabels: Record<SessionState, string> = {
    CREATED: "Siap mulai", READY: "Siap foto", SHOOTING: "Pengambilan foto",
    PREVIEW: "Periksa hasil foto", CONFIRMED: "Foto tersimpan", PROCESSING: "Sedang diproses",
    PRINTING: "Sedang dicetak", PRINTED: "Cetak selesai", COMPLETED: "Selesai", FAILED: "Sesi terhenti", RETRY: "Menunggu percobaan ulang",
  };

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <header className="min-h-16 px-4 py-3 sm:px-6 bg-surface/80 border-b border-border/80 flex flex-wrap gap-3 items-center justify-between backdrop-blur shrink-0">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button variant="outline" size="icon" aria-label="Kembali ke dashboard" onClick={() => router.push("/dashboard")} className="shrink-0"><ArrowLeft className="h-4 w-4" /></Button>
          <div className="min-w-0 flex-1"><span className="font-bold break-words">{station?.name || "Station booth"}</span><p className="text-xs break-words text-foreground-secondary">{eventName || "Memuat event..."}</p></div>
          {store.sessionCode && <span className="text-xs px-2 py-0.5 bg-surface-muted rounded-md border border-border font-mono break-all">{store.sessionCode}</span>}
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-foreground-secondary">
          <span>Kamera: <strong className={cameraActive ? "text-success" : "text-warning"}>{cameraActive ? "Aktif" : "Belum tersedia"}</strong></span>
          <details className="max-w-full"><summary className="cursor-pointer">Konfigurasi printer</summary><p className="mt-2 break-words">QZ: {printerConnected ? activePrinterName || "Terhubung, printer belum dipilih" : "Belum terhubung"}. Koneksi ini hanya untuk konfigurasi, bukan bukti cetak.</p></details>
        </div>
      </header>

      {(error || cameraError || !eventActive && !loading) && <div role="alert" className="mx-4 mt-4 rounded-xl border border-error/30 bg-error/10 p-4 text-sm break-words">{error || cameraError || "Event belum aktif. Aktifkan event sebelum memulai sesi."}</div>}
      {loading && <div role="status" className="px-6 pt-4 text-sm text-foreground-secondary">Memuat station dan sesi tersimpan...</div>}

      <main className="mx-auto w-full max-w-[1600px] flex-1 flex flex-col lg:flex-row p-4 sm:p-6 gap-4 sm:gap-6">
        <div className={`min-w-0 flex-1 relative bg-surface/60 rounded-3xl border border-border overflow-hidden flex items-center justify-center shadow-2xl ${store.state === SessionState.CREATED || isShooting ? "aspect-video min-h-[240px] sm:min-h-[420px] lg:aspect-auto" : "self-start w-full"}`}>
          <video ref={videoRef} autoPlay playsInline muted onLoadedData={() => setCameraActive(true)} className={`w-full h-full absolute inset-0 object-cover ${cameraActive ? "block" : "invisible"}`} />
          {!cameraActive && store.state !== SessionState.PREVIEW && preHardware && <div className="text-center p-6 text-foreground-secondary"><p className="font-semibold">Kamera diperlukan untuk mengambil foto</p><p className="mt-2 text-sm">Izinkan akses kamera. Jika kamera terputus, sambungkan kembali lalu muat ulang halaman.</p></div>}
          {store.isCountingDown && <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-20"><div className="text-[80px] sm:text-[140px] text-white font-black tabular-nums drop-shadow-2xl">{store.countdown}</div></div>}

          {store.state === SessionState.PREVIEW && (
            <div className="relative w-full z-30 flex flex-col bg-background/95 p-3 backdrop-blur-md sm:p-4">
              <div className="relative my-auto w-full max-w-4xl shrink-0 self-center overflow-hidden rounded-[26px] border border-border/80 bg-surface p-4 shadow-2xl sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <Button variant="outline" disabled={busy} onClick={() => void run(abandonSession)} className="gap-2"><ArrowLeft className="h-4 w-4" />Mulai ulang</Button>
                  <span className="text-xs font-semibold text-primary">Preview cetak</span>
                </div>
                <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
                  <div className="rounded-[22px] border border-border bg-background/70 p-3">
                    {previewLoading ? <div className="flex min-h-[280px] items-center justify-center text-sm">Preparing preview...</div> : previewImageUrl ? <img src={previewImageUrl} alt="Final strip preview" className="mx-auto max-h-[52vh] w-full rounded-[14px] object-contain" /> : <p className="p-8 text-sm">Preview unavailable. Originals remain saved.</p>}
                  </div>
                  <div className="space-y-4 rounded-[22px] border border-border bg-surface/60 p-5">
                    <p className="text-xs font-semibold text-foreground-secondary">Foto asli sudah tersimpan</p>
                    <h3 className="text-2xl font-black tracking-tight sm:text-3xl">Periksa hasil foto</h3>
                    <div className="grid grid-cols-2 gap-3"><div className="rounded-2xl border border-border bg-background/70 p-3"><p className="text-xs text-foreground-secondary">Format</p><p className="mt-2 text-lg font-bold">4x6</p></div><div className="rounded-2xl border border-border bg-background/70 p-3"><p className="text-xs text-foreground-secondary">Shots</p><p className="mt-2 text-lg font-bold">{store.photos.length} photos</p></div></div>
                    <p className="rounded-2xl border border-border bg-background/70 p-4 text-sm leading-relaxed">Konfirmasi untuk menyimpan hasil akhir dan membuat galeri. Permintaan cetak dicatat jika printer sudah dipilih, tetapi pengiriman ke printer masih menunggu integrasi Local Agent.</p>
                    <Button size="lg" disabled={busy || previewLoading || !previewImageUrl} onClick={() => void run(confirmAndQueue)} className="w-full whitespace-normal">{busy ? "Menyimpan..." : station?.printer_id ? "Simpan & minta cetak" : "Simpan foto"}</Button>
                    {!station?.printer_id && <p className="text-sm text-warning">Foto tetap dapat disimpan. Pilih printer di menu Stations untuk meminta cetak.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {isConfirmed && (
            <div className="relative w-full bg-background/95 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6 z-30 gap-5 text-center">
              <Printer className="h-12 w-12 text-primary" />
              <h2 className="text-2xl sm:text-3xl font-extrabold">{printJobId ? "Permintaan cetak tercatat" : "Foto berhasil disimpan"}</h2>
              <p className="max-w-lg text-sm text-foreground-secondary">{dispatchMessage || "Your FINAL photo is persisted. Request printing when the station printer is assigned."}</p>
              <p className="text-sm text-warning">Status ini belum memastikan foto sudah tercetak.</p>
              {store.galleryToken ? <QRCodeDisplay token={store.galleryToken} /> : <p className="text-xs text-foreground-muted">Tautan galeri belum tersedia.</p>}
              {galleryError && <p role="alert" className="max-w-lg text-sm text-warning">Gallery: {galleryError}</p>}
              {!store.galleryToken && <Button variant="outline" disabled={busy} onClick={() => void run(issueGallery)}>{busy ? "Memproses..." : "Buat tautan galeri"}</Button>}
              {!printJobId && <Button variant="secondary" disabled={busy || !station?.printer_id} onClick={() => void run(confirmAndQueue)}>{busy ? "Mencatat..." : "Minta cetak"}</Button>}
              <div className="flex w-full flex-col sm:flex-row sm:flex-wrap justify-center gap-3">
                <Button size="lg" disabled={busy} onClick={resetForNextSession}>Mulai sesi baru</Button>
                <Button variant="outline" size="lg" onClick={() => router.push(`/dashboard/sessions/${store.sessionId}`)}>Detail sesi & cetak ulang</Button>
              </div>
            </div>
          )}

          {!preHardware && !isConfirmed && <div className="relative w-full bg-background/95 p-8 flex flex-col items-center justify-center gap-4 text-center z-30"><h2 className="text-2xl font-bold">{stateLabels[store.state]}</h2><p className="text-sm text-foreground-secondary">Buka detail sesi untuk memeriksa status pemrosesan dan bukti cetak.</p><Button onClick={() => router.push(`/dashboard/sessions/${store.sessionId}`)}>Detail sesi</Button>{[SessionState.FAILED, SessionState.COMPLETED].includes(store.state) && <Button variant="outline" disabled={busy} onClick={resetForNextSession}>Mulai sesi baru</Button>}</div>}
        </div>

        <aside className="w-full min-w-0 lg:w-80 xl:w-96 lg:shrink-0 flex flex-col gap-4">
          <div className="flex-1 bg-surface/60 rounded-3xl border border-border p-4 sm:p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4"><h3 className="font-bold text-sm">Foto sesi</h3><span className="shrink-0 text-xs text-foreground-secondary font-mono">{store.photos.length} / {store.totalSlots}</span></div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                {Array.from({ length: store.totalSlots }, (_, slot) => {
                  const captured = store.photos.find(photo => photo.slotIndex === slot);
                  const current = store.activeSlotIndex === slot && isShooting;
                  return <div key={slot} className={`aspect-video rounded-2xl border-2 flex items-center justify-center overflow-hidden ${captured ? "border-success/60 bg-surface-muted" : current ? "border-primary bg-primary/10" : "border-border bg-background/40 border-dashed"}`}>{captured ? <img src={captured.dataUrl} alt={`Foto tersimpan ${slot + 1}`} className="w-full h-full object-contain" /> : <span className="text-xs font-semibold text-foreground-muted">{current ? "Berikutnya: " : ""}Foto {slot + 1}</span>}</div>;
                })}
              </div>
            </div>
            <div className="mt-5 pt-5 border-t border-border/80 space-y-3">
              {store.state === SessionState.CREATED && <Button size="lg" disabled={!loaded || loading || busy || !station || !eventActive || !cameraActive} onClick={() => void run(startSession)} className="w-full" title="Mulai sesi dengan kamera aktif">{busy ? "Menyiapkan sesi..." : store.sessionId ? "Lanjutkan sesi" : "Mulai sesi foto"}</Button>}
              {isShooting && <Button size="lg" disabled={!loaded || loading || busy || store.isCountingDown || !cameraActive} onClick={triggerPhotoCountdown} className="w-full" title="Ambil foto setelah hitungan mundur 3 detik">{busy ? "Menyimpan foto..." : store.isCountingDown ? `Bersiap... ${store.countdown}` : store.photos.length === store.totalSlots ? "Lihat hasil foto" : `Ambil foto ${store.activeSlotIndex + 1}`}</Button>}
              {preHardware && store.sessionId && !store.isCountingDown && <Button variant="outline" disabled={busy} onClick={() => void run(abandonSession)} className="w-full" title="Hentikan sesi ini dan mulai sesi baru">Hentikan & mulai ulang</Button>}
              <p className="text-xs text-foreground-secondary">Status: {store.sessionId ? stateLabels[store.state] : "Belum dimulai"}. Foto berikutnya tersedia setelah foto sebelumnya berhasil disimpan.</p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
