import './config/env.js';
import { createApp } from './app.js';
import { initializeDatabase, openDatabase } from './config/database.js';

const port = Number(process.env.PORT || 3000);
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port');

const db = initializeDatabase(openDatabase());
const app = createApp(db);
const server = app.listen(port, () => console.log(`THE THIRD GUESS API listening at http://localhost:${port}`));

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
