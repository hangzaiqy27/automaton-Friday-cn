import Database from 'better-sqlite3';

export type Db = Database.Database;

export type DbOptions = {
  path: string;
};

export function openDb(opts: DbOptions): Db {
  const db = new Database(opts.path);
  // better-sqlite3 pragma
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

export function migrate(db: Db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      ts INTEGER NOT NULL,
      level TEXT NOT NULL,
      actor TEXT NOT NULL,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      correlation_id TEXT,
      payload_json TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_audit_events_ts ON audit_events(ts);
    CREATE INDEX IF NOT EXISTS idx_audit_events_type ON audit_events(type);

    CREATE TABLE IF NOT EXISTS approvals (
      id TEXT PRIMARY KEY,
      ts_created INTEGER NOT NULL,
      ts_decided INTEGER,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      action_type TEXT NOT NULL,
      cost_cny INTEGER NOT NULL,
      hard_block INTEGER NOT NULL,
      request_json TEXT NOT NULL,
      decision_json TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_approvals_status ON approvals(status);
    CREATE INDEX IF NOT EXISTS idx_approvals_created ON approvals(ts_created);

    CREATE TABLE IF NOT EXISTS budgets_daily (
      day TEXT PRIMARY KEY, -- YYYY-MM-DD
      spent_cny INTEGER NOT NULL
    );
  `);
}
