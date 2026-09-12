// Photobooth Management Platform & Local Agent v2.0 - Client Controller

// --- STATE MANAGEMENT ---
const state = {
  activeView: 'booth',
  isOffline: false,
  cameraAdapter: 'webrtc',
  boothSession: {
    status: 'IDLE', // IDLE, READY, SHOOTING, PREVIEW, PROCESSING, COMPLETED
    sessionCode: null,
    currentSlot: 0,
    totalSlots: 3,
    photos: []
  },
  sqlite: {
    pendingSessions: 0,
    pendingPhotos: 0
  },
  kpis: {
    sessions: 149,
    prints: 163
  },
  sessions: [
    { code: 'GLA-8842', name: 'Jordan & Maya Taylor', station: 'Station Alpha', status: 'COMPLETED', token: 'gala-vip-sample-token-8842' },
    { code: 'GLA-8841', name: 'Dr. Sarah Chen', station: 'Station Alpha', status: 'COMPLETED', token: 'gala-vip-8841-sec' },
    { code: 'GLA-8840', name: 'Marcus & Liam', station: 'Station Beta', status: 'COMPLETED', token: 'gala-beta-8840' }
  ],
  auditLogs: [
    { action: 'PRINT_JOB_SUCCESS', detail: 'DNP DS620 • 1 copy • 2s ago', tag: 'PRINT' },
    { action: 'SESSION_PROCESS', detail: 'GLA-8842 • 3 photos composed • 18s ago', tag: 'SESSION' },
    { action: 'STATION_HEARTBEAT', detail: 'sta-alpha • status: READY • 32s ago', tag: 'HEARTBEAT' }
  ]
};

// --- DOM REFERENCES ---
const boothVideo = document.getElementById('boothVideo');
const boothCanvas = document.getElementById('boothSimulationCanvas');
const countdownOverlay = document.getElementById('countdownOverlay');
const countdownNumber = document.getElementById('countdownNumber');
const shutterFlash = document.getElementById('shutterFlash');
const sessionBadge = document.getElementById('sessionBadge');
const btnStartSession = document.getElementById('btnStartSession');
const btnCapturePhoto = document.getElementById('btnCapturePhoto');
const previewActions = document.getElementById('previewActions');
const processingNotice = document.getElementById('processingNotice');
const slotProgressText = document.getElementById('slotProgressText');
const completionModal = document.getElementById('completionModal');

// --- INITIALIZATION ---
window.addEventListener('DOMContentLoaded', () => {
  initCamera();
  renderSessionsTable();
  renderAuditLogs();
});

// --- NAVIGATION ---
function switchView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll('.view-container').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-tab-btn').forEach(btn => btn.classList.remove('active'));

  const targetView = document.getElementById(`view-${viewName}`);
  if (targetView) targetView.classList.add('active');

  const navBtns = document.querySelectorAll('.nav-tab-btn');
  const viewMap = { booth: 0, dashboard: 1, agent: 2, template: 3, gallery: 4 };
  if (navBtns[viewMap[viewName]]) {
    navBtns[viewMap[viewName]].classList.add('active');
  }
}

// --- CAMERA SUBSYSTEM ---
let videoStream = null;

async function initCamera() {
  if (state.cameraAdapter === 'webrtc' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      videoStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
      boothVideo.srcObject = videoStream;
      boothVideo.style.display = 'block';
      boothCanvas.style.display = 'none';
      document.getElementById('activeCameraBadge').textContent = 'Camera: Live WebRTC';
      return;
    } catch (e) {
      console.warn('Hardware camera unavailable, running in simulation mode:', e);
    }
  }
  runCameraSimulation();
}

function runCameraSimulation() {
  boothVideo.style.display = 'none';
  boothCanvas.style.display = 'block';
  document.getElementById('activeCameraBadge').textContent = `Camera: ${state.cameraAdapter.toUpperCase()} (Live Sim)`;

  const ctx = boothCanvas.getContext('2d');
  boothCanvas.width = 1280;
  boothCanvas.height = 720;

  function drawSim() {
    if (state.activeView === 'booth' && boothCanvas.style.display !== 'none') {
      const time = Date.now() * 0.002;
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      // Draw subtle grid & live target frame
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.2)';
      ctx.lineWidth = 2;
      ctx.strokeRect(200, 100, 880, 520);

      // Corner brackets
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      const bl = 40;
      // top-left
      ctx.beginPath(); ctx.moveTo(200, 100 + bl); ctx.lineTo(200, 100); ctx.lineTo(200 + bl, 100); ctx.stroke();
      // top-right
      ctx.beginPath(); ctx.moveTo(1080 - bl, 100); ctx.lineTo(1080, 100); ctx.lineTo(1080, 100 + bl); ctx.stroke();
      // bottom-left
      ctx.beginPath(); ctx.moveTo(200, 620 - bl); ctx.lineTo(200, 620); ctx.lineTo(200 + bl, 620); ctx.stroke();
      // bottom-right
      ctx.beginPath(); ctx.moveTo(1080 - bl, 620); ctx.lineTo(1080, 620); ctx.lineTo(1080, 620 - bl); ctx.stroke();

      // Viewfinder pulse indicator
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(640, 360, 10 + Math.sin(time) * 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Hardware Sensor Active • ${state.cameraAdapter.toUpperCase()}`, 640, 420);
    }
    requestAnimationFrame(drawSim);
  }
  requestAnimationFrame(drawSim);
}

function changeCameraAdapter(type) {
  state.cameraAdapter = type;
  document.getElementById('agentCamStatus').textContent = type.toUpperCase() + ' READY';
  addAuditLog('CAMERA_CONFIG_CHANGE', `Switched active station camera to ${type.toUpperCase()}`);
  initCamera();
}

// --- BOOTH WORKFLOW & STATE MACHINE ---
function startBoothSession() {
  const code = 'GLA-' + Math.floor(1000 + Math.random() * 9000);
  state.boothSession.sessionCode = code;
  state.boothSession.status = 'READY';
  state.boothSession.currentSlot = 0;
  state.boothSession.photos = [];

  sessionBadge.textContent = `SESSION: ${code}`;
  slotProgressText.textContent = `0 / 3 SHOTS`;

  // Reset UI slots
  for (let i = 0; i < 3; i++) {
    const slotEl = document.getElementById(`slot-${i}`);
    slotEl.className = 'strip-slot' + (i === 0 ? ' active' : '');
    slotEl.innerHTML = `<span class="slot-badge">Shot #${i + 1}</span><span class="slot-placeholder" style="font-size:0.8rem; color:var(--text-muted); font-weight:600;">Slot ${i + 1}</span>`;
  }

  btnStartSession.style.display = 'none';
  btnCapturePhoto.style.display = 'inline-flex';
  btnCapturePhoto.textContent = '📸 Take Photo #1';
  previewActions.style.display = 'none';
  processingNotice.style.display = 'none';

  addAuditLog('SESSION_START', `Station Alpha started session ${code}`);
}

function triggerCountdownAndCapture() {
  btnCapturePhoto.disabled = true;
  countdownOverlay.classList.add('active');

  let count = 3;
  countdownNumber.textContent = count;

  const interval = setInterval(() => {
    count--;
    if (count > 0) {
      countdownNumber.textContent = count;
    } else {
      clearInterval(interval);
      countdownOverlay.classList.remove('active');
      btnCapturePhoto.disabled = false;
      captureCurrentSlot();
    }
  }, 1000);
}

function captureCurrentSlot() {
  // Shutter Flash
  shutterFlash.classList.add('flash');
  setTimeout(() => shutterFlash.classList.remove('flash'), 300);

  const slot = state.boothSession.currentSlot;

  // Capture canvas snapshot
  const offCanvas = document.createElement('canvas');
  offCanvas.width = 640;
  offCanvas.height = 480;
  const ctx = offCanvas.getContext('2d');

  if (boothVideo.style.display !== 'none' && videoStream) {
    ctx.drawImage(boothVideo, 0, 0, 640, 480);
  } else {
    // Generate styled snapshot
    const hue = (slot * 90 + 200) % 360;
    ctx.fillStyle = `hsl(${hue}, 60%, 25%)`;
    ctx.fillRect(0, 0, 640, 480);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Shot #${slot + 1} Captured`, 320, 240);
  }

  const dataUrl = offCanvas.toDataURL('image/jpeg');
  state.boothSession.photos.push(dataUrl);

  // Update Slot UI
  const slotEl = document.getElementById(`slot-${slot}`);
  slotEl.className = 'strip-slot filled';
  slotEl.innerHTML = `<span class="slot-badge">Shot #${slot + 1}</span><img src="${dataUrl}" alt="Shot ${slot + 1}"/>`;

  state.boothSession.currentSlot++;
  slotProgressText.textContent = `${state.boothSession.currentSlot} / 3 SHOTS`;

  if (state.boothSession.currentSlot < 3) {
    const nextSlotEl = document.getElementById(`slot-${state.boothSession.currentSlot}`);
    if (nextSlotEl) nextSlotEl.classList.add('active');
    btnCapturePhoto.textContent = `📸 Take Photo #${state.boothSession.currentSlot + 1}`;
  } else {
    // All 3 shots captured -> enter PREVIEW
    state.boothSession.status = 'PREVIEW';
    btnCapturePhoto.style.display = 'none';
    previewActions.style.display = 'flex';
  }

  if (state.isOffline) {
    state.sqlite.pendingPhotos++;
    updateSqliteCounters();
  }
}

function retakeCurrentSession() {
  startBoothSession();
}

function confirmAndPrintSession() {
  previewActions.style.display = 'none';
  processingNotice.style.display = 'block';

  const code = state.boothSession.sessionCode;
  const token = `gal_${Math.random().toString(36).substring(2, 10)}`;

  // Simulate Dye-Sub Physical Print Job
  document.getElementById('spoolerStatusText').textContent = `PRINTING: Session ${code} (1 copy) via DNP DS620...`;

  setTimeout(() => {
    processingNotice.style.display = 'none';
    btnStartSession.style.display = 'inline-flex';
    document.getElementById('spoolerStatusText').textContent = `PRINTED: Job for ${code} finished`;

    // Increment KPIs
    state.kpis.sessions++;
    state.kpis.prints++;
    document.getElementById('kpiSessionCount').textContent = state.kpis.sessions;
    document.getElementById('kpiPrintCount').textContent = state.kpis.prints;

    // Add session to table
    state.sessions.unshift({
      code,
      name: 'Guest Session',
      station: 'Station Alpha',
      status: 'COMPLETED',
      token
    });
    renderSessionsTable();

    addAuditLog('SESSION_CONFIRM_PRINT', `Session ${code} printed • Token: ${token}`);

    if (state.isOffline) {
      state.sqlite.pendingSessions++;
      updateSqliteCounters();
    }

    // Show completion modal with QR
    document.getElementById('modalSessionToken').textContent = `/gallery/${token}`;
    completionModal.classList.add('active');
  }, 2200);
}

function closeCompletionModal() {
  completionModal.classList.remove('active');
  sessionBadge.textContent = 'SESSION: IDLE';
}

// --- DASHBOARD REPRINT & AUDIT FEED ---
function triggerReprint(sessionCode) {
  addAuditLog('REPRINT', `Operator initiated reprint for session ${sessionCode}`);
  state.kpis.prints++;
  document.getElementById('kpiPrintCount').textContent = state.kpis.prints;
  document.getElementById('spoolerStatusText').textContent = `REPRINTING: ${sessionCode} sent to DNP DS620`;
  alert(`Reprint job created for ${sessionCode}. Sent to DNP DS620 Dye-Sub Queue.`);
}

function renderSessionsTable() {
  const tbody = document.getElementById('sessionsTableBody');
  if (!tbody) return;
  tbody.innerHTML = state.sessions.map(s => `
    <tr>
      <td><span class="code-tag">${s.code}</span></td>
      <td><strong>${s.name}</strong></td>
      <td>${s.station}</td>
      <td><span class="status-pill" style="padding: 2px 8px;"><span class="status-dot"></span> ${s.status}</span></td>
      <td><span style="font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; color: var(--accent-sky);">${s.token.substring(0, 16)}...</span></td>
      <td style="text-align: right;">
        <button class="btn-secondary" style="font-size: 0.75rem; padding: 4px 10px;" onclick="triggerReprint('${s.code}')">Reprint</button>
      </td>
    </tr>
  `).join('');
}

function addAuditLog(action, detail) {
  state.auditLogs.unshift({ action, detail });
  if (state.auditLogs.length > 8) state.auditLogs.pop();
  renderAuditLogs();
}

function renderAuditLogs() {
  const feed = document.getElementById('auditLogFeed');
  if (!feed) return;
  feed.innerHTML = state.auditLogs.map(l => `
    <div style="border-left: 2px solid var(--accent-indigo); padding-left: 10px;">
      <div style="color: #ffffff; font-weight: 700;">${l.action}</div>
      <div style="color: var(--text-muted); font-size: 0.7rem; margin-top: 2px;">${l.detail}</div>
    </div>
  `).join('');
}

function refreshFleetStatus() {
  addAuditLog('FLEET_PING', 'Manual health pulse sent to all stations');
  alert('All 2 stations responded with HEALTH: 100% OK');
}

// --- OFFLINE SYNC SIMULATOR ---
function toggleOfflineMode(isOffline) {
  state.isOffline = isOffline;
  const statusLabel = document.getElementById('offlineStatusLabel');
  const globalText = document.getElementById('globalAgentText');

  if (isOffline) {
    statusLabel.textContent = 'DISCONNECTED (OFFLINE MODE)';
    statusLabel.style.color = 'var(--accent-amber)';
    globalText.textContent = 'AGENT: OFFLINE (QUEUE ACTIVE)';
    addAuditLog('NETWORK_OFFLINE', 'Station disconnected from cloud. Switched to local SQLite spooler.');
  } else {
    statusLabel.textContent = 'CONNECTED';
    statusLabel.style.color = 'var(--accent-emerald)';
    globalText.textContent = 'AGENT: ONLINE';
    addAuditLog('NETWORK_RESTORED', 'Network restored. Ready for sync.');
  }
}

function updateSqliteCounters() {
  document.getElementById('sqlitePendingSessions').textContent = state.sqlite.pendingSessions;
  document.getElementById('sqlitePendingPhotos').textContent = state.sqlite.pendingPhotos;
}

function triggerManualSync() {
  if (state.isOffline) {
    alert('Cannot sync while Offline Mode is active. Turn off the offline switch first.');
    return;
  }
  const btn = document.getElementById('btnTriggerSync');
  btn.disabled = true;
  btn.innerHTML = '<span>⏳</span> Syncing SQLite Journal to Supabase...';

  setTimeout(() => {
    const s = state.sqlite.pendingSessions;
    const p = state.sqlite.pendingPhotos;
    state.sqlite.pendingSessions = 0;
    state.sqlite.pendingPhotos = 0;
    updateSqliteCounters();

    btn.disabled = false;
    btn.innerHTML = '<span>☁️</span> Sync SQLite to Cloud';
    addAuditLog('AGENT_SYNC_SUCCESS', `Synced ${s} sessions and ${p} photos to Supabase Cloud`);
    alert(`Synchronization Complete! Uploaded ${s} sessions and ${p} photos to Supabase Storage.`);
  }, 1200);
}

// --- TEMPLATE STUDIO PREVIEW ---
function updateTemplatePreview() {
  const eventName = document.getElementById('varEventName').value;
  const eventDate = document.getElementById('varDate').value;
  const sessionCode = document.getElementById('varSessionCode').value;

  document.getElementById('previewEventTitle').textContent = eventName;
  document.getElementById('previewEventDate').textContent = `${eventDate} • Session ${sessionCode}`;
}

// --- DIGITAL GALLERY CONTROLS ---
function loadGalleryToken(type) {
  const validBox = document.getElementById('galleryValidContent');
  const expiredBox = document.getElementById('galleryExpiredContent');

  if (type === 'valid') {
    validBox.style.display = 'flex';
    expiredBox.style.display = 'none';
  } else {
    validBox.style.display = 'none';
    expiredBox.style.display = 'block';
  }
}
