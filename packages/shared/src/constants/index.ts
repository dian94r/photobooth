export const SYSTEM_DEFAULTS = {
  PHOTOS_PER_SESSION: 3,
  COUNTDOWN_SECONDS: 3,
  PREVIEW_TIMEOUT_SECONDS: 45,
  GALLERY_EXPIRY_DAYS: 7,
  HEARTBEAT_INTERVAL_MS: 5000,
  HEARTBEAT_TIMEOUT_MS: 15000,
  MAX_PRINT_RETRIES: 3,
  DEFAULT_PRINT_COPIES: 1,
  CANVAS_WIDTH: 1200,
  CANVAS_HEIGHT: 1800,
  CANVAS_DPI: 300
} as const;

export const STORAGE_PATHS = {
  ORIGINAL: 'original',
  PROCESSED: 'processed',
  FINAL: 'final',
  THUMBNAIL: 'thumbnail'
} as const;

export const WEBSOCKET_CHANNELS = {
  STATION_HEARTBEAT: 'station:heartbeat',
  PRINT_DISPATCH: 'print:dispatch',
  PRINT_STATUS: 'print:status',
  CAMERA_TRIGGER: 'camera:trigger',
  OFFLINE_SYNC: 'sync:agent'
} as const;
