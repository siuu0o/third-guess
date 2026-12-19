import { SqliteAdapter } from './sqliteAdapter.js';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = fileURLToPath(new URL('../../', import.meta.url));
const schemaPath = fileURLToPath(new URL('../../database/schema.sql', import.meta.url));

export function resolveDatabasePath(path = process.env.DATABASE_PATH || './database/game.db') {
  if (path === ':memory:') return path;
  return isAbsolute(path) ? path : resolve(backendRoot, path);
}

export function openDatabase(path) {
  const databasePath = resolveDatabasePath(path);
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
  const db = new SqliteAdapter(databasePath);
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  if (databasePath !== ':memory:') db.pragma('journal_mode = WAL');
  return db;
}

export function initializeDatabase(db) {
  db.exec(readFileSync(schemaPath, 'utf8'));
  return db;
}
