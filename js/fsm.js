/**
 * Photo Session Finite State Machine (FSM)
 * Compliant with Module 6 & FSD page 9 specification
 * 
 * 12 Discrete States:
 * CREATED → READY → SHOOTING → PREVIEW → CONFIRMED → PROCESSING → PRINTING → PRINTED → COMPLETED (→ EXPIRED / DELETED)
 */

class PhotoSessionFSM {
  static STATES = {
    CREATED: 'CREATED',
    READY: 'READY',
    SHOOTING: 'SHOOTING',
    PREVIEW: 'PREVIEW',
    CONFIRMED: 'CONFIRMED',
    PROCESSING: 'PROCESSING',
    PRINTING: 'PRINTING',
    PRINTED: 'PRINTED',
    COMPLETED: 'COMPLETED',
    EXPIRED: 'EXPIRED',
    DELETED: 'DELETED',
    FAILED: 'FAILED'
  };

  constructor(config = {}) {
    this.sessionId = config.sessionId || ('ses_' + Math.random().toString(36).substring(2, 9));
    this.totalSlots = config.totalSlots || 3; // 1, 2, or 4 slots
    this.maxRetakesPerSlot = 5; // Rule R-08

    this.state = PhotoSessionFSM.STATES.CREATED;
    this.currentSlotIndex = 0;
    this.frames = new Array(this.totalSlots).fill(null);
    this.retakeCounts = new Array(this.totalSlots).fill(0);
    this.history = [];
    this.listeners = [];

    this._recordHistory('Session created');
  }

  getState() {
    return this.state;
  }

  isState(queryState) {
    return this.state === queryState;
  }

  onStateChange(callback) {
    this.listeners.push(callback);
  }

  _transition(nextState, reason = '') {
    const prevState = this.state;
    this.state = nextState;
    this._recordHistory(`Transition: ${prevState} -> ${nextState} (${reason})`);
    this.listeners.forEach(cb => cb({ prevState, nextState, session: this, reason }));
  }

  _recordHistory(event) {
    this.history.push({
      timestamp: new Date().toISOString(),
      state: this.state,
      event
    });
  }

  // --- ACTIONS ---

  prepareKiosk() {
    if (this.state === PhotoSessionFSM.STATES.CREATED) {
      this._transition(PhotoSessionFSM.STATES.READY, 'Hardware & template validated');
      return true;
    }
    return false;
  }

  startShooting() {
    if (this.state === PhotoSessionFSM.STATES.READY || this.state === PhotoSessionFSM.STATES.CREATED) {
      this.currentSlotIndex = 0;
      this._transition(PhotoSessionFSM.STATES.SHOOTING, 'User triggered session start');
      return true;
    }
    return false;
  }

  recordCapturedFrame(imageDataUrl, slotIndex = null) {
    if (this.state !== PhotoSessionFSM.STATES.SHOOTING && this.state !== PhotoSessionFSM.STATES.PREVIEW) {
      console.warn('Cannot capture in state:', this.state);
      return false;
    }

    const targetSlot = slotIndex !== null ? slotIndex : this.currentSlotIndex;
    this.frames[targetSlot] = imageDataUrl;
    this._recordHistory(`Captured frame for slot #${targetSlot + 1}`);

    // Check if all slots are filled
    const allFilled = this.frames.every(f => f !== null);

    if (allFilled) {
      this._transition(PhotoSessionFSM.STATES.PREVIEW, 'All slots captured');
    } else {
      this.currentSlotIndex = this.frames.findIndex(f => f === null);
    }
    return true;
  }

  /**
   * Selective retake per slot (Rule R-08: Max 5 retakes per slot)
   * @param {number} slotIndex 
   */
  requestSelectiveRetake(slotIndex) {
    if (this.state !== PhotoSessionFSM.STATES.PREVIEW) {
      throw new Error('Selective retake only permitted during PREVIEW state');
    }

    if (this.retakeCounts[slotIndex] >= this.maxRetakesPerSlot) {
      throw new Error(`Batas toleransi pengambilan ulang (${this.maxRetakesPerSlot} kali) telah tercapai untuk slot #${slotIndex + 1}`);
    }

    this.retakeCounts[slotIndex]++;
    this.frames[slotIndex] = null;
    this.currentSlotIndex = slotIndex;
    this._transition(PhotoSessionFSM.STATES.SHOOTING, `Selective retake on slot #${slotIndex + 1} (Attempt ${this.retakeCounts[slotIndex]}/${this.maxRetakesPerSlot})`);
    return true;
  }

  confirmPreview() {
    if (this.state === PhotoSessionFSM.STATES.PREVIEW) {
      this._transition(PhotoSessionFSM.STATES.CONFIRMED, 'User approved layout and print copies');
      return true;
    }
    return false;
  }

  startProcessing() {
    if (this.state === PhotoSessionFSM.STATES.CONFIRMED) {
      this._transition(PhotoSessionFSM.STATES.PROCESSING, 'Canvas compositor & sharp pipeline active');
      return true;
    }
    return false;
  }

  dispatchPrinting() {
    if (this.state === PhotoSessionFSM.STATES.PROCESSING || this.state === PhotoSessionFSM.STATES.CONFIRMED) {
      this._transition(PhotoSessionFSM.STATES.PRINTING, 'Job submitted to OS print spooler');
      return true;
    }
    return false;
  }

  markPrinted() {
    if (this.state === PhotoSessionFSM.STATES.PRINTING) {
      this._transition(PhotoSessionFSM.STATES.PRINTED, 'Physical dye-sub cut completed');
      return true;
    }
    return false;
  }

  complete() {
    if (this.state === PhotoSessionFSM.STATES.PRINTED || this.state === PhotoSessionFSM.STATES.PRINTING) {
      this._transition(PhotoSessionFSM.STATES.COMPLETED, 'Session completed and QR gallery published');
      return true;
    }
    return false;
  }

  expire() {
    this._transition(PhotoSessionFSM.STATES.EXPIRED, 'Retention deadline passed (HTTP 410)');
  }

  delete(reason = 'UU PDP Right to Erasure') {
    this.frames = [];
    this._transition(PhotoSessionFSM.STATES.DELETED, reason);
  }

  fail(reason = 'Hardware fault') {
    this._transition(PhotoSessionFSM.STATES.FAILED, reason);
  }
}

window.PhotoSessionFSM = PhotoSessionFSM;
