import { HttpError, badInput } from '../utils/httpError.js';

// 명세서 4.1: 공식 스토리 첫 도전만 점수 대상. 점수 = 성공 시도별 기본 점수 × 난이도 배율
const BASE_SCORE = { 1: 100, 2: 70, 3: 40 };
const DIFFICULTY_MULTIPLIER = { EASY: 1, NORMAL: 1.5, HARD: 2, EXPERT: 2.5 };
const SESSION_STATUSES = new Set(['IN_PROGRESS', 'CLEARED', 'FAILED']);

export const isScoreEligible = (storyType, attemptNo) => storyType === 'OFFICIAL' && attemptNo === 1;

export function calculateScore(status, attemptsUsed, difficulty) {
  if (status !== 'CLEARED') return 0;
  return Math.round(BASE_SCORE[attemptsUsed] * DIFFICULTY_MULTIPLIER[difficulty]);
}

// 호출자의 트랜잭션 안에서 실행한다. UNIQUE(session_id), UNIQUE(user_id,story_id)가 중복 기록을 막는다.
export function recordScore(db, { userId, storyId, sessionId, score, at }) {
  db.prepare('INSERT INTO score_records (user_id,story_id,session_id,score,created_at) VALUES (?,?,?,?,?)')
    .run(userId, storyId, sessionId, score, at);
}

// 점수 기능 도입 전에 끝난 공식 첫 도전 세션의 점수를 세션 기록으로 다시 계산해 넣는다. 반복 실행해도 중복되지 않는다.
export function backfillScores(db) {
  return db.transaction(() => {
    const rows = db.prepare(`SELECT gs.id,gs.user_id,gs.story_id,gs.status,gs.attempts_used,gs.finished_at,s.difficulty
      FROM game_sessions gs JOIN stories s ON s.id=gs.story_id
      WHERE s.type='OFFICIAL' AND gs.attempt_no=1 AND gs.status IN ('CLEARED','FAILED')
        AND NOT EXISTS (SELECT 1 FROM score_records sr WHERE sr.session_id=gs.id)
      ORDER BY gs.id`).all();
    for (const row of rows) {
      recordScore(db, { userId: row.user_id, storyId: row.story_id, sessionId: row.id,
        score: calculateScore(row.status, row.attempts_used, row.difficulty), at: row.finished_at });
    }
    return rows.length;
  }).immediate();
}

function positiveInteger(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback;
  if (!/^[1-9]\d*$/.test(String(value))) throw badInput();
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > max) throw badInput();
  return number;
}

function paging(query, defaultLimit) {
  const page = positiveInteger(query.page, 1);
  const limit = positiveInteger(query.limit, defaultLimit, 50);
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) throw badInput();
  return { page, limit, offset };
}

// 순위: 점수 합계 내림차순 → 점수 대상 공식 성공 수 내림차순 → 사용자 ID 오름차순
const rankingSql = `SELECT u.id AS userId, u.nickname, sum(sr.score) AS score,
    sum(CASE WHEN sr.score > 0 THEN 1 ELSE 0 END) AS clearedCount,
    ROW_NUMBER() OVER (ORDER BY sum(sr.score) DESC, sum(CASE WHEN sr.score > 0 THEN 1 ELSE 0 END) DESC, u.id ASC) AS rank
  FROM score_records sr JOIN users u ON u.id=sr.user_id GROUP BY u.id`;

export function getRankings(db, query = {}, userId = 0) {
  const { page, limit, offset } = paging(query, 20);
  const totalCount = db.prepare('SELECT count(DISTINCT user_id) AS count FROM score_records').get().count;
  const items = db.prepare(`SELECT rank,userId,nickname,score,clearedCount FROM (${rankingSql}) ORDER BY rank LIMIT ? OFFSET ?`).all(limit, offset);
  const me = userId ? db.prepare(`SELECT rank,userId,nickname,score,clearedCount FROM (${rankingSql}) WHERE userId=?`).get(userId) : null;
  return { items, meta: { page, limit, totalCount, totalPages: Math.ceil(totalCount / limit) }, myRank: me?.rank ?? null, me: me ?? null };
}

export function listHistory(db, userId, query = {}) {
  const status = query.status || null;
  if (status && !SESSION_STATUSES.has(status)) throw badInput();
  const { page, limit, offset } = paging(query, 10);
  const where = status ? 'gs.user_id=? AND gs.status=?' : 'gs.user_id=?';
  const params = status ? [userId, status] : [userId];
  const totalCount = db.prepare(`SELECT count(*) AS count FROM game_sessions gs WHERE ${where}`).get(...params).count;
  const rows = db.prepare(`SELECT gs.id AS sessionId, gs.story_id AS storyId, s.title, s.type, s.difficulty, s.status AS storyStatus,
      gs.attempt_no AS attemptNo, gs.attempts_used AS attemptsUsed, gs.status, gs.started_at AS startedAt, gs.finished_at AS finishedAt,
      sr.score AS scoreEarned
    FROM game_sessions gs JOIN stories s ON s.id=gs.story_id LEFT JOIN score_records sr ON sr.session_id=gs.id
    WHERE ${where} ORDER BY gs.started_at DESC, gs.id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
  const counts = { IN_PROGRESS: 0, CLEARED: 0, FAILED: 0 };
  for (const row of db.prepare('SELECT status, count(*) AS count FROM game_sessions WHERE user_id=? GROUP BY status').all(userId)) counts[row.status] = row.count;
  return {
    items: rows.map((row) => ({ ...row, scoreEligible: isScoreEligible(row.type, row.attemptNo), storyAvailable: row.storyStatus === 'PUBLISHED' })),
    meta: { page, limit, totalCount, totalPages: Math.ceil(totalCount / limit) },
    counts,
  };
}

export function getStats(db, userId) {
  const score = db.prepare('SELECT COALESCE(sum(score),0) AS score FROM score_records WHERE user_id=?').get(userId).score;
  const clearedCount = db.prepare("SELECT count(DISTINCT story_id) AS count FROM game_sessions WHERE user_id=? AND status='CLEARED'").get(userId).count;
  const first = db.prepare(`SELECT count(*) AS finished, sum(CASE WHEN status='CLEARED' THEN 1 ELSE 0 END) AS cleared
    FROM game_sessions WHERE user_id=? AND attempt_no=1 AND status IN ('CLEARED','FAILED')`).get(userId);
  const createdStoryCount = db.prepare("SELECT count(*) AS count FROM stories WHERE type='COMMUNITY' AND author_id=? AND status!='DELETED'").get(userId).count;
  const rank = db.prepare(`SELECT rank FROM (${rankingSql}) WHERE userId=?`).get(userId)?.rank ?? null;
  return {
    score, clearedCount, finishedCount: first.finished,
    clearRate: first.finished ? Math.round((1000 * first.cleared) / first.finished) / 10 : null,
    createdStoryCount, rank,
  };
}

export function setLike(db, rawStoryId, userId, liked) {
  const storyId = positiveInteger(rawStoryId);
  return db.transaction(() => {
    const story = db.prepare("SELECT id,type,author_id FROM stories WHERE id=? AND status='PUBLISHED'").get(storyId);
    if (!story) throw new HttpError(404, 'NOT_FOUND', '스토리를 찾을 수 없습니다.');
    if (story.type === 'COMMUNITY' && story.author_id === userId) throw new HttpError(403, 'FORBIDDEN', '자신이 만든 스토리에는 좋아요를 누를 수 없습니다.');
    if (liked) db.prepare('INSERT OR IGNORE INTO story_likes (user_id,story_id,created_at) VALUES (?,?,?)').run(userId, storyId, new Date().toISOString());
    else db.prepare('DELETE FROM story_likes WHERE user_id=? AND story_id=?').run(userId, storyId);
    const likeCount = db.prepare('SELECT count(*) AS count FROM story_likes WHERE story_id=?').get(storyId).count;
    return { liked, likeCount };
  }).immediate();
}
