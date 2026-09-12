export interface AgentConfig {
  stationId: string;
  tenantId: string;
  apiKey: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  wsPort: number;
  sqlitePath: string;
  localAssetsDir: string;
  heartbeatIntervalMs: number;
  offlineQueueLimit: number;
}

export function loadAgentConfig(): AgentConfig {
  return {
    stationId: process.env.AGENT_STATION_ID || 'sta_local_dev',
    tenantId: process.env.AGENT_TENANT_ID || 'ten_default',
    apiKey: process.env.AGENT_API_KEY || 'dev_key',
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321',
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    wsPort: Number(process.env.AGENT_WS_PORT) || 8765,
    sqlitePath: process.env.AGENT_SQLITE_PATH || './data/agent.sqlite',
    localAssetsDir: process.env.AGENT_LOCAL_ASSETS_DIR || './data/assets',
    heartbeatIntervalMs: Number(process.env.AGENT_HEARTBEAT_INTERVAL_MS) || 5000,
    offlineQueueLimit: 1000
  };
}
