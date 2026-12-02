import { createRequire } from 'node:module';

// Vitest 2's Vite resolver predates node:sqlite; Node's own resolver loads it here.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

function rowObject(row) {
  return row === undefined ? undefined : { ...row };
}

function safeInteger(value, field) {
  if (typeof value === 'bigint') {
    if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
      throw new RangeError(`${field} is outside the JavaScript safe integer range`);
    }
    return Number(value);
  }
  return value;
}

function mark(error, stage) {
  if (error && typeof error === 'object') error.transactionStage = stage;
  return error;
}

export class SqliteAdapter {
  #native;
  #transactionActive = false;

  constructor(path) {
    this.#native = new DatabaseSync(path, {
      allowExtension: false,
      enableForeignKeyConstraints: true,
      readBigInts: false,
      timeout: 5000,
    });
  }

  prepare(sql) {
    const statement = this.#native.prepare(sql);
    return {
      run: (...params) => {
        const result = statement.run(...params);
        return {
          changes: safeInteger(result.changes, 'changes'),
          lastInsertRowid: safeInteger(result.lastInsertRowid, 'lastInsertRowid'),
        };
      },
      get: (...params) => rowObject(statement.get(...params)),
      all: (...params) => statement.all(...params).map(rowObject),
    };
  }

  exec(sql) { return this.#native.exec(sql); }
  close() { return this.#native.close(); }

  pragma(input, options = {}) {
    if (typeof input !== 'string') throw new TypeError('Invalid PRAGMA');
    const match = /^([a-z_]+)(?:\s*=\s*(ON|OFF|\d+|WAL))?$/i.exec(input.trim());
    if (!match) throw new TypeError('Unsupported PRAGMA syntax');
    const rows = this.prepare(`PRAGMA ${match[1]}${match[2] ? ` = ${match[2]}` : ''}`).all();
    return options.simple ? (rows[0] ? Object.values(rows[0])[0] : undefined) : rows;
  }

  transaction(callback) {
    if (typeof callback !== 'function') throw new TypeError('Transaction callback must be a function');
    if (callback.constructor.name === 'AsyncFunction') throw new TypeError('Async transaction callbacks are unsupported');
    return { immediate: (...args) => this.#immediate(callback, args) };
  }

  #immediate(callback, args) {
    if (this.#transactionActive) throw new Error('Nested transactions are unsupported');
    try {
      this.#native.exec('BEGIN IMMEDIATE');
    } catch (error) { throw mark(error, 'begin'); }
    this.#transactionActive = true;
    let stage = 'callback';
    try {
      const result = callback(...args);
      if (result && typeof result.then === 'function') {
        result.catch?.(() => {});
        throw new TypeError('Transaction callback must return synchronously');
      }
      stage = 'commit';
      this.#native.exec('COMMIT');
      return result;
    } catch (error) {
      try { this.#native.exec('ROLLBACK'); }
      catch (rollbackError) {
        const combined = new AggregateError([error, rollbackError], `Transaction ${stage} and rollback both failed`, { cause: error });
        combined.transactionStage = 'rollback';
        throw combined;
      }
      throw mark(error, stage);
    } finally { this.#transactionActive = false; }
  }
}
