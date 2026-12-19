import '../src/config/env.js';
import { readFileSync } from 'node:fs';
import { initializeDatabase, openDatabase } from '../src/config/database.js';
import { seedOfficialStories } from '../src/services/officialSeed.js';

const stories = JSON.parse(readFileSync(new URL('./officialStories.json', import.meta.url), 'utf8'));
const db = initializeDatabase(openDatabase());
try {
  console.log(`공식 스토리 삽입: ${seedOfficialStories(db, stories)}건 (콘텐츠 파일: ${stories.length}건)`);
} finally {
  db.close();
}
