import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initializeDatabase, openDatabase } from '../src/config/database.js';

let db;
let app;
beforeEach(() => {
  db = initializeDatabase(openDatabase(':memory:'));
  app = createApp(db);
});
afterEach(() => db.close());

describe('initial setup', () => {
  it('initializes all nine tables with foreign keys enabled', () => {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map((row) => row.name);
    expect(tables).toHaveLength(9);
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
  });

  it('serves a database-backed health response and JSON API 404', async () => {
    await request(app).get('/api/health').expect(200, { status: 'ok', database: 'ok' });
    const missing = await request(app).get('/api/missing').expect(404);
    expect(missing.headers['content-type']).toMatch(/json/);
    expect(missing.body.code).toBe('NOT_FOUND');
  });
});
