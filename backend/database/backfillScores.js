import '../src/config/env.js';
import { initializeDatabase, openDatabase, resolveDatabasePath } from '../src/config/database.js';
import { backfillScores } from '../src/services/recordService.js';

// 점수 기능 도입 전에 끝난 공식 첫 도전의 점수를 세션 기록으로 계산해 넣는다. 기존 행은 바꾸지 않고, 반복 실행해도 중복되지 않는다.
const db = openDatabase();
try {
  initializeDatabase(db);
  const inserted = backfillScores(db);
  console.log(`점수 기록 보완: ${inserted}건 (${resolveDatabasePath()})`);
} finally {
  db.close();
}
