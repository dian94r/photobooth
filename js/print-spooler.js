/**
 * Print Spooler & Idempotent BullMQ Worker Simulation
 * Compliant with Module 4 & 11, BR-008, BR-012, and Rules R-08, R-09, R-10
 */

class PrintSpooler {
  constructor(options = {}) {
    this.printerModel = options.printerModel || 'DNP DS620 High-Speed Dye-Sub';
    this.totalRollCapacity = options.totalRollCapacity || 400;
    this.paperRemaining = options.paperRemaining || 284;
    this.status = 'READY'; // 'READY' | 'PRINTING' | 'OFFLINE' | 'ERROR'

    this.jobs = [
      {
        id: 'job_dnp_901',
        sessionId: 'ses_904811',
        clientName: 'Claire & Julian',
        copies: 2,
        status: 'COMPLETED',
        idempotencyKey: 'idem_77a102bc',
        progress: 100,
        retries: 0,
        createdAt: '14:28:10'
      },
      {
        id: 'job_dnp_902',
        sessionId: 'ses_904812',
        clientName: 'Henri & Laurent',
        copies: 2,
        status: 'COMPLETED',
        idempotencyKey: 'idem_9f4b88210c',
        progress: 100,
        retries: 0,
        createdAt: '14:32:45'
      }
    ];

    this.idempotencyRegistry = new Map();
    this.jobs.forEach(j => this.idempotencyRegistry.set(j.idempotencyKey, j));

    this.listeners = [];
  }

  onUpdate(callback) {
    this.listeners.push(callback);
  }

  _notify() {
    this.listeners.forEach(cb => cb(this));
  }

  /**
   * Idempotent Print Dispatch (Rule R-08, BR-008)
   * Prevents duplicate print sheets when double-clicked or retried
   */
  async dispatchJob(params) {
    const { sessionId, copies = 1, idempotencyKey, clientName = 'Guest Gala Session', compositeDataUrl } = params;

    // Strict Idempotency Check
    if (this.idempotencyRegistry.has(idempotencyKey)) {
      const existingJob = this.idempotencyRegistry.get(idempotencyKey);
      console.warn(`[Spooler] Duplicate request ignored for idempotencyKey: ${idempotencyKey}`);
      return {
        job: existingJob,
        isDuplicate: true,
        message: 'Idempotency Guard: Existing physical job returned without double-printing.'
      };
    }

    // Check paper stock
    if (this.paperRemaining < copies) {
      const err = new Error('Kertas atau tinta ribbon printer habis');
      err.code = 'E-PRN-02';
      err.http = 503;
      throw err;
    }

    const newJob = {
      id: 'job_dnp_' + Math.floor(1000 + Math.random() * 9000),
      sessionId,
      clientName,
      copies,
      status: 'QUEUED',
      idempotencyKey,
      progress: 0,
      retries: 0,
      compositeDataUrl,
      createdAt: new Date().toLocaleTimeString()
    };

    this.jobs.unshift(newJob);
    this.idempotencyRegistry.set(idempotencyKey, newJob);
    this._notify();

    // Start Asynchronous BullMQ Worker Simulation
    this._processJobAsync(newJob);

    return {
      job: newJob,
      isDuplicate: false,
      message: 'Print job successfully spooled to DNP OS driver.'
    };
  }

  _processJobAsync(job) {
    // Step 1: Transition to PRINTING
    setTimeout(() => {
      job.status = 'PRINTING';
      job.progress = 25;
      this._notify();

      // Step 2: Dye-sub thermal ribbon transfer
      const interval = setInterval(() => {
        job.progress += 25;
        if (job.progress >= 100) {
          clearInterval(interval);
          job.status = 'COMPLETED';
          this.paperRemaining = Math.max(0, this.paperRemaining - job.copies);
          this._notify();
        } else {
          this._notify();
        }
      }, 700);
    }, 500);
  }

  /**
   * Execute authorized reprint with mandatory rationale (BR-016)
   */
  async authorizeReprint(sessionId, copies, reason, operatorName = 'Maya P.') {
    if (!reason || reason.trim().length === 0) {
      throw new Error('Authorized reason is mandatory for physical reprints (BR-016)');
    }

    const reprintIdemKey = `reprint_${sessionId}_${Date.now()}`;
    const result = await this.dispatchJob({
      sessionId,
      copies,
      idempotencyKey: reprintIdemKey,
      clientName: `[REPRINT] ${sessionId}`
    });

    return {
      ...result,
      reason,
      operatorName
    };
  }

  getJobs() {
    return this.jobs;
  }
}

window.PrintSpooler = PrintSpooler;
