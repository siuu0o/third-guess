import '../src/config/env.js';
import { initializeDatabase, openDatabase, resolveDatabasePath } from '../src/config/database.js';

const db = openDatabase();
try {
  initializeDatabase(db);
  console.log(`SQLite schema initialized: ${resolveDatabasePath()}`);
} finally {
  db.close();
}
