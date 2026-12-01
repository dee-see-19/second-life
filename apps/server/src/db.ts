import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

/** Migrazioni in ordine: mai modificarne una già pubblicata, solo aggiungerne. */
const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE users (
    user_id            TEXT PRIMARY KEY,
    display_name       TEXT NOT NULL,
    access_key_hash    TEXT NOT NULL UNIQUE,
    webhook_token_hash TEXT NOT NULL UNIQUE,
    created_at         INTEGER NOT NULL
  );
  CREATE TABLE sessions (
    session_hash TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    expires_at   INTEGER NOT NULL
  );
  CREATE INDEX sessions_expires_at ON sessions(expires_at);
  CREATE TABLE user_state (
    user_id    TEXT PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    state_json TEXT NOT NULL
  );
  CREATE TABLE kv (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
];

export function openDatabase(dbPath: string): Database {
  if (dbPath !== ':memory:') mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  migrate(db);
  return db;
}

function migrate(db: Database): void {
  const row = db.prepare('PRAGMA user_version').get();
  const current = typeof row?.user_version === 'number' ? row.user_version : 0;
  for (let version = current; version < MIGRATIONS.length; version++) {
    const sql = MIGRATIONS[version];
    if (sql === undefined) break;
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${version + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}
