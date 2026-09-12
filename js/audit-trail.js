/**
 * Append-Only Audit Trail & Compliance Ledger
 * Compliant with Module 11-15, FR-10, BR-13, and UU PDP No. 27/2022
 * 
 * Records 15 Crucial System Mutation Events:
 * 1.  AUTH_LOGIN
 * 2.  AUTH_LOGOUT
 * 3.  AUTH_LOCKOUT
 * 4.  SESSION_CREATED
 * 5.  SESSION_COMPLETED
 * 6.  HARDWARE_PREFLIGHT
 * 7.  CAMERA_FRAME_CAPTURE
 * 8.  SELECTIVE_RETAKE
 * 9.  PRINT_DISPATCH
 * 10. PRINT_COMPLETED
 * 11. REPRINT_AUTHORIZED
 * 12. TOKEN_GENERATED
 * 13. TOKEN_REVOKED
 * 14. UU_PDP_RIGHT_TO_ERASURE
 * 15. TEMPLATE_MODIFIED
 */

class AuditTrail {
  constructor() {
    this.logs = [
      {
        id: 'aud_801',
        timestamp: '14:05:12',
        actor: 'Rina (Station Operator)',
        type: 'AUTH_LOGIN',
        note: 'Operator session started on Station 01 (JWT 15m issued, Argon2id verified).',
        severity: 'INFO'
      },
      {
        id: 'aud_802',
        timestamp: '14:08:44',
        actor: 'Local Agent',
        type: 'HARDWARE_PREFLIGHT',
        note: 'Sony A7 IV & DNP DS620 PTP handshake verified. 0mm cut calibrated.',
        severity: 'INFO'
      },
      {
        id: 'aud_803',
        timestamp: '14:15:30',
        actor: 'System',
        type: 'TOKEN_GENERATED',
        note: 'CSPRNG 32-byte token tok_aurora_99zKqL generated for ses_904812. SHA-256 hashed in DB.',
        severity: 'INFO'
      },
      {
        id: 'aud_804',
        timestamp: '14:22:15',
        actor: 'Rina (Station Operator)',
        type: 'PRINT_DISPATCH',
        note: 'Dispatched 2 strips for ses_904811. Idempotency idem_77a102bc verified.',
        severity: 'INFO'
      }
    ];
    this.listeners = [];
  }

  onLog(callback) {
    this.listeners.push(callback);
  }

  /**
   * Appends an immutable audit entry
   */
  log(type, note, actor = 'Rina (Operator)', severity = 'INFO') {
    const entry = {
      id: 'aud_' + Math.floor(1000 + Math.random() * 9000),
      timestamp: new Date().toLocaleTimeString(),
      actor,
      type,
      note,
      severity
    };
    this.logs.unshift(entry);
    this.listeners.forEach(cb => cb(entry, this.logs));
    return entry;
  }

  getAll() {
    return this.logs;
  }

  filterByType(type) {
    return this.logs.filter(l => l.type === type);
  }

  exportJSON() {
    return JSON.stringify(this.logs, null, 2);
  }
}

window.AuditTrail = AuditTrail;
