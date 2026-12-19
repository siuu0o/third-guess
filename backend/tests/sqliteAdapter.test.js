import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SqliteAdapter } from '../src/config/sqliteAdapter.js';
import { initializeDatabase, openDatabase } from '../src/config/database.js';

const databases = [];
const directories = [];
const open = (path = ':memory:') => {
  const db = path === ':memory:' ? openDatabase(path) : new SqliteAdapter(path);
  databases.push(db);
  return db;
};
afterEach(() => {
  for (const db of databases.splice(0)) { try { db.close(); } catch { /* already closed */ } }
  for (const dir of directories.splice(0)) {
    const target = resolve(dir);
    if (!target.startsWith(`${resolve(tmpdir())}${sep}`) || !basename(target).startsWith('third-guess-adapter-')) {
      throw new Error('Refusing to remove a directory outside the test area');
    }
    rmSync(target, { recursive: true, force: true });
  }
});

describe('node:sqlite compatibility adapter', () => {
  it('binds parameters, returns plain rows, and keeps integer result shapes', () => {
    const db = initializeDatabase(open());
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(db.pragma('busy_timeout', { simple: true })).toBe(5000);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()).toHaveLength(9);
    const insert = db.prepare('INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)');
    const result = insert.run('adapter_1', '테스트', 'hash', '2026-01-01', '2026-01-01');
    expect(result).toEqual({ changes: 1, lastInsertRowid: 1 });
    expect(typeof result.lastInsertRowid).toBe('number');
    const row = db.prepare('SELECT id,username FROM users WHERE id=?').get(result.lastInsertRowid);
    expect(row).toEqual({ id: 1, username: 'adapter_1' });
    expect(Object.getPrototypeOf(row)).toBe(Object.prototype);
    expect(db.prepare('SELECT id FROM users WHERE id=?').get(999)).toBeUndefined();
    expect(db.prepare('SELECT id FROM users WHERE username=?').all('adapter_1')).toEqual([{ id: 1 }]);
    expect(db.prepare('UPDATE users SET nickname=? WHERE id=?').run('변경됨', 1).changes).toBe(1);
  });

  it('preserves extended SQLite error codes without treating CHECK or FK as UNIQUE', () => {
    const db = initializeDatabase(open());
    db.prepare("INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)")
      .run('adapter_1', '테스트', 'hash', '2026-01-01', '2026-01-01');
    const duplicate = () => db.prepare("INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)")
      .run('adapter_1', '다른닉', 'hash', '2026-01-01', '2026-01-01');
    expect(duplicate).toThrowError(expect.objectContaining({ code: 'ERR_SQLITE_ERROR', errcode: 2067 }));
    const check = () => db.prepare("INSERT INTO stories (author_id,type,title,description,question,category,difficulty,initial_clue_limit,first_wrong_clue_bonus,second_wrong_clue_bonus,explanation,status,created_at,updated_at) VALUES (1,'COMMUNITY','x','','','MYSTERY','NORMAL',0,1,1,'','DRAFT','2026-01-01','2026-01-01')").run();
    expect(check).toThrowError(expect.objectContaining({ code: 'ERR_SQLITE_ERROR', errcode: 275 }));
    const foreign = () => db.prepare("INSERT INTO game_sessions (user_id,story_id,attempt_no,status,started_at) VALUES (1,999,1,'IN_PROGRESS','2026-01-01')").run();
    expect(foreign).toThrowError(expect.objectContaining({ code: 'ERR_SQLITE_ERROR', errcode: 787 }));
  });

  it('rolls back callback errors and rejects async or nested transactions', () => {
    const db = open();
    db.exec('CREATE TABLE item (id INTEGER PRIMARY KEY, value TEXT)');
    const fail = new Error('failed work');
    expect(() => db.transaction(() => { db.prepare('INSERT INTO item(value) VALUES (?)').run('a'); throw fail; }).immediate()).toThrow(fail);
    expect(db.prepare('SELECT count(*) n FROM item').get().n).toBe(0);
    expect(() => db.transaction(async () => {}).immediate()).toThrow('Async transaction callbacks are unsupported');
    expect(() => db.transaction(() => db.transaction(() => {}).immediate()).immediate()).toThrow('Nested transactions are unsupported');
    expect(() => db.transaction(() => { db.prepare('INSERT INTO item(value) VALUES (?)').run('b'); return Promise.resolve(); }).immediate()).toThrow('must return synchronously');
    expect(db.prepare('SELECT count(*) n FROM item').get().n).toBe(0);
  });

  it('distinguishes BEGIN and COMMIT failure and preserves original errors if rollback also fails', () => {
    const dir = mkdtempSync(join(tmpdir(), 'third-guess-adapter-'));
    directories.push(dir);
    const file = join(dir, 'busy.db');
    const first = open(file);
    const second = open(file);
    first.exec('CREATE TABLE parent (id INTEGER PRIMARY KEY)');
    second.pragma('busy_timeout = 1');
    first.exec('BEGIN IMMEDIATE');
    try {
      let begin;
      try { second.transaction(() => {}).immediate(); } catch (error) { begin = error; }
      expect(begin).toMatchObject({ code: 'ERR_SQLITE_ERROR', errcode: 5, transactionStage: 'begin' });
    } finally { first.exec('ROLLBACK'); }
    first.exec('CREATE TABLE child (parent_id INTEGER REFERENCES parent(id) DEFERRABLE INITIALLY DEFERRED)');
    let commit;
    try { first.transaction(() => first.prepare('INSERT INTO child(parent_id) VALUES (?)').run(99)).immediate(); }
    catch (error) { commit = error; }
    expect(commit).toMatchObject({ code: 'ERR_SQLITE_ERROR', errcode: 787, transactionStage: 'commit' });
    expect(first.prepare('SELECT count(*) n FROM child').get().n).toBe(0);
    const original = new Error('original');
    let rollback;
    try { first.transaction(() => { first.exec('ROLLBACK'); throw original; }).immediate(); }
    catch (error) { rollback = error; }
    expect(rollback).toBeInstanceOf(AggregateError);
    expect(rollback.transactionStage).toBe('rollback');
    expect(rollback.errors[0]).toBe(original);
    expect(rollback.errors[1].code).toBe('ERR_SQLITE_ERROR');
  });

  it('persists file data with WAL and safely binds BigInt values in range', () => {
    const dir = mkdtempSync(join(tmpdir(), 'third-guess-adapter-'));
    directories.push(dir);
    const file = join(dir, 'persist.db');
    const db = open(file);
    expect(db.pragma('journal_mode = WAL', { simple: true }).toLowerCase()).toBe('wal');
    db.exec('CREATE TABLE item (id INTEGER PRIMARY KEY, value INTEGER)');
    db.prepare('INSERT INTO item(value) VALUES (?)').run(123n);
    db.prepare('INSERT INTO item(value) VALUES (?)').run(9223372036854775807n);
    expect(() => db.prepare('SELECT value FROM item WHERE id=2').get()).toThrowError(expect.objectContaining({ code: 'ERR_OUT_OF_RANGE' }));
    db.close(); databases.splice(databases.indexOf(db), 1);
    const reopened = open(file);
    expect(reopened.prepare('SELECT value FROM item WHERE id=1').get()).toEqual({ value: 123 });
    expect(reopened.pragma('foreign_keys', { simple: true })).toBe(1);
  });
});
