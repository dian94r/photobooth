import fs from 'fs';
import path from 'path';

export interface SqliteDbClient {
  exec(sql: string): void;
  run(sql: string, params?: unknown[]): void;
  all<T = unknown>(sql: string, params?: unknown[]): T[];
  get<T = unknown>(sql: string, params?: unknown[]): T | undefined;
}

export class LocalDatabase {
  private db: SqliteDbClient | null = null;

  constructor(private dbPath: string) {}

  public init(): void {
    if (this.db) return;
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    try {
      // Dynamic require for better-sqlite3 in Electron/Node runtime
      const DatabaseConstructor = require('better-sqlite3');
      const sqliteInstance = new DatabaseConstructor(this.dbPath);
      sqliteInstance.pragma('journal_mode = WAL');

      this.db = {
        exec: (sql: string) => sqliteInstance.exec(sql),
        run: (sql: string, params: unknown[] = []) => sqliteInstance.prepare(sql).run(...params),
        all: <T>(sql: string, params: unknown[] = []) => sqliteInstance.prepare(sql).all(...params) as T[],
        get: <T>(sql: string, params: unknown[] = []) => sqliteInstance.prepare(sql).get(...params) as T | undefined,
      };

      this.runMigrations();
      console.log(`[LocalDatabase] SQLite initialized at ${this.dbPath}`);
    } catch (e) {
      console.warn('[LocalDatabase] Native SQLite driver not loaded, using in-memory mock fallback for dev/testing:', (e as Error).message);
      this.initFallbackMock();
    }
  }

  private runMigrations(): void {
    if (!this.db) return;
    const migrationFile = path.join(__dirname, 'migrations', '001_initial.sql');
    if (fs.existsSync(migrationFile)) {
      const sql = fs.readFileSync(migrationFile, 'utf-8');
      this.db.exec(sql);
    }
  }

  private initFallbackMock(): void {
    const memoryStore = new Map<string, any[]>();
    this.db = {
      exec: (_sql: string) => {},
      run: (_sql: string, _params: unknown[] = []) => {},
      all: <T>(_sql: string, _params: unknown[] = []) => [] as T[],
      get: <T>(_sql: string, _params: unknown[] = []) => undefined as T | undefined,
    };
  }

  public getClient(): SqliteDbClient {
    if (!this.db) {
      this.init();
    }
    return this.db!;
  }
}
