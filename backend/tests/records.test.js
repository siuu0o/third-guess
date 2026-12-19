import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { initializeDatabase, openDatabase } from '../src/config/database.js';
import { seedOfficialStories } from '../src/services/officialSeed.js';
import { backfillScores, calculateScore } from '../src/services/recordService.js';
import { COOKIE_NAME, ISSUER, AUDIENCE } from '../src/middleware/authenticate.js';

const stories = JSON.parse(readFileSync(new URL('../database/officialStories.json', import.meta.url), 'utf8'));
const secret = 'record-tests-secret-longer-than-32-characters';
const origin = 'http://localhost:5173';
let db;
let app;
const cookie = (id) => `${COOKIE_NAME}=${jwt.sign({}, secret, { algorithm: 'HS256', subject: String(id), issuer: ISSUER, audience: AUDIENCE, expiresIn: '1h' })}`;
const call = (method, path, user = 1) => request(app)[method](path).set('Origin', origin).set('Cookie', cookie(user));
const guest = (path) => request(app).get(path);
const choices = (storyId) => db.prepare('SELECT id,is_correct FROM choices WHERE story_id=? ORDER BY display_order').all(storyId);
const officialIds = (difficulty) => db.prepare("SELECT id FROM stories WHERE type='OFFICIAL' AND difficulty=? ORDER BY id").all(difficulty).map((row) => row.id);
const answer = (sessionId, choiceId, user = 1, requestId = randomUUID()) => call('post', `/api/games/${sessionId}/answers`, user).send({ choiceId, requestId });
const scoreRows = () => db.prepare('SELECT user_id,story_id,session_id,score FROM score_records ORDER BY id').all();

// wrong번 오답을 낸 뒤 clear=true면 정답을 제출한다. 세 번 오답이면 실패로 끝난다.
async function play(user, storyId, { wrong = 0, clear = true } = {}) {
  const game = (await call('post', '/api/games', user).send({ storyId }).expect(201)).body;
  const list = choices(storyId);
  let last = null;
  for (const choice of list.filter((c) => !c.is_correct).slice(0, wrong)) last = (await answer(game.id, choice.id, user).expect(200)).body;
  if (clear) last = (await answer(game.id, list.find((c) => c.is_correct).id, user).expect(200)).body;
  return { game, last };
}

function communityStory(authorId, status = 'PUBLISHED') {
  const now = new Date().toISOString();
  const id = db.prepare(`INSERT INTO stories (author_id,type,title,description,question,category,difficulty,initial_clue_limit,first_wrong_clue_bonus,second_wrong_clue_bonus,explanation,status,created_at,updated_at,published_at)
    VALUES (?,'COMMUNITY','사용자 사건','사용자가 만든 사건 설명입니다. 스무 자 이상입니다.','무슨 일이 있었을까?','MYSTERY','EXPERT',1,1,1,'해설',?,?,?,?)`)
    .run(authorId, status, now, now, now).lastInsertRowid;
  for (let i = 0; i < 3; i++) db.prepare('INSERT INTO clues (story_id,title,content,display_order) VALUES (?,?,?,?)').run(id, `단서 ${i}`, `내용 ${i}`, i);
  for (let i = 0; i < 6; i++) db.prepare('INSERT INTO choices (story_id,content,display_order,is_correct) VALUES (?,?,?,?)').run(id, `선택지 ${i}`, i, i === 0 ? 1 : 0);
  return Number(id);
}

beforeEach(() => {
  db = initializeDatabase(openDatabase(':memory:'));
  seedOfficialStories(db, stories);
  const insert = db.prepare('INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)');
  for (let i = 1; i <= 5; i++) insert.run(`player_${i}`, `플레이어 ${i}`, 'hash', '2026-01-01', '2026-01-01');
  app = createApp(db, { jwtSecret: secret, appOrigin: origin });
});
afterEach(() => db.close());

describe('official scoring', () => {
  it('follows the base score and difficulty multiplier table', () => {
    expect(calculateScore('CLEARED', 1, 'EASY')).toBe(100);
    expect(calculateScore('CLEARED', 2, 'NORMAL')).toBe(105);
    expect(calculateScore('CLEARED', 3, 'HARD')).toBe(80);
    expect(calculateScore('CLEARED', 1, 'EXPERT')).toBe(250);
    expect(calculateScore('CLEARED', 3, 'EXPERT')).toBe(100);
    expect(calculateScore('FAILED', 3, 'EXPERT')).toBe(0);
  });

  it('records first official attempts in the answer transaction, including a 0-point failure', async () => {
    const [easy] = officialIds('EASY');
    const [normal] = officialIds('NORMAL');
    const [hard] = officialIds('HARD');
    const [expert] = officialIds('EXPERT');
    const progress = await play(1, normal, { wrong: 1, clear: false });
    expect(progress.game.scoreEligible).toBe(true);
    expect(progress.last).toMatchObject({ status: 'IN_PROGRESS', scoreEarned: 0 });
    expect(scoreRows()).toHaveLength(0);
    expect((await answer(progress.game.id, choices(normal).find((c) => c.is_correct).id).expect(200)).body.scoreEarned).toBe(105);
    expect((await play(1, easy)).last.scoreEarned).toBe(100);
    expect((await play(1, hard, { wrong: 2 })).last.scoreEarned).toBe(80);
    const failed = await play(1, expert, { wrong: 3, clear: false });
    expect(failed.last).toMatchObject({ status: 'FAILED', scoreEarned: 0 });
    expect(scoreRows().map((row) => [row.story_id, row.score])).toEqual([[normal, 105], [easy, 100], [hard, 80], [expert, 0]]);
    const result = (await call('get', `/api/games/${failed.game.id}/result`).expect(200)).body;
    expect(result).toMatchObject({ scoreEligible: true, scoreEarned: 0, difficulty: 'EXPERT', type: 'OFFICIAL' });
  });

  it('gives no score to retries or community stories', async () => {
    const [easy] = officialIds('EASY');
    const first = await play(1, easy, { wrong: 3, clear: false });
    const retry = (await call('post', `/api/games/${first.game.id}/retry`).expect(201)).body;
    expect(retry.scoreEligible).toBe(false);
    expect((await answer(retry.id, choices(easy).find((c) => c.is_correct).id).expect(200)).body.scoreEarned).toBeNull();
    const community = communityStory(2);
    const played = await play(1, community);
    expect(played.game.scoreEligible).toBe(false);
    expect(played.last.scoreEarned).toBeNull();
    expect((await call('get', `/api/games/${played.game.id}/result`).expect(200)).body.scoreEarned).toBeNull();
    expect(scoreRows()).toEqual([{ user_id: 1, story_id: easy, session_id: first.game.id, score: 0 }]);
  });

  it('does not duplicate a score when the final answer request is replayed', async () => {
    const [easy] = officialIds('EASY');
    const game = (await call('post', '/api/games').send({ storyId: easy }).expect(201)).body;
    const requestId = randomUUID();
    const correct = choices(easy).find((c) => c.is_correct).id;
    const first = (await answer(game.id, correct, 1, requestId).expect(200)).body;
    expect((await answer(game.id, correct, 1, requestId).expect(200)).body).toEqual(first);
    await answer(game.id, choices(easy).find((c) => !c.is_correct).id).expect(409);
    expect(scoreRows()).toHaveLength(1);
  });

  it('rolls back the session and attempt when the score insert fails', async () => {
    const [easy] = officialIds('EASY');
    const game = (await call('post', '/api/games').send({ storyId: easy }).expect(201)).body;
    db.exec("CREATE TRIGGER fail_score BEFORE INSERT ON score_records BEGIN SELECT RAISE(ABORT,'forced'); END;");
    await answer(game.id, choices(easy).find((c) => c.is_correct).id).expect(500);
    expect(db.prepare('SELECT attempts_used,status,finished_at FROM game_sessions WHERE id=?').get(game.id)).toEqual({ attempts_used: 0, status: 'IN_PROGRESS', finished_at: null });
    expect(db.prepare('SELECT count(*) count FROM answer_attempts').get().count).toBe(0);
    expect(scoreRows()).toHaveLength(0);
    db.exec('DROP TRIGGER fail_score');
    expect((await answer(game.id, choices(easy).find((c) => c.is_correct).id).expect(200)).body.scoreEarned).toBe(100);
  });

  it('backfills scores for first attempts finished before scoring, idempotently', async () => {
    const [easy, easy2] = officialIds('EASY');
    const cleared = await play(1, easy, { wrong: 1 });
    const failed = await play(2, easy2, { wrong: 3, clear: false });
    const retry = (await call('post', `/api/games/${cleared.game.id}/retry`).expect(201)).body;
    await answer(retry.id, choices(easy).find((c) => c.is_correct).id).expect(200);
    db.exec('DELETE FROM score_records');
    expect(backfillScores(db)).toBe(2);
    expect(backfillScores(db)).toBe(0);
    expect(scoreRows()).toEqual([
      { user_id: 1, story_id: easy, session_id: cleared.game.id, score: 70 },
      { user_id: 2, story_id: easy2, session_id: failed.game.id, score: 0 },
    ]);
  });
});

describe('rankings', () => {
  it('orders by total score, then cleared count, then user id, and reports my rank', async () => {
    const [easy1, easy2] = officialIds('EASY');
    const [normal] = officialIds('NORMAL');
    const [hard] = officialIds('HARD');
    await play(1, normal); // 150
    await play(2, easy1); // 100
    await play(3, easy1); // 100, 2번과 동점 → ID 순
    await play(4, hard, { wrong: 2 }); // 80, 성공 1건
    await play(5, easy1, { wrong: 2 }); // 40
    await play(5, easy2, { wrong: 2 }); // 40 → 80, 성공 2건이라 4번보다 위
    const ranking = (await guest('/api/rankings').expect(200)).body;
    expect(ranking.items.map((item) => [item.rank, item.userId, item.score, item.clearedCount])).toEqual([
      [1, 1, 150, 1], [2, 2, 100, 1], [3, 3, 100, 1], [4, 5, 80, 2], [5, 4, 80, 1],
    ]);
    expect(ranking.items[0].nickname).toBe('플레이어 1');
    expect(ranking.myRank).toBeNull();
    expect(ranking.meta).toEqual({ page: 1, limit: 20, totalCount: 5, totalPages: 1 });
    const mine = (await call('get', '/api/rankings', 4).expect(200)).body;
    expect(mine.myRank).toBe(5);
    expect(mine.me).toMatchObject({ userId: 4, score: 80, clearedCount: 1 });
    const paged = (await guest('/api/rankings?page=2&limit=2').expect(200)).body;
    expect(paged.items.map((item) => item.rank)).toEqual([3, 4]);
  });

  it('counts failures as 0-point participation and rejects bad paging', async () => {
    const [easy] = officialIds('EASY');
    await play(1, easy, { wrong: 3, clear: false });
    const ranking = (await guest('/api/rankings').expect(200)).body;
    expect(ranking.items).toEqual([{ rank: 1, userId: 1, nickname: '플레이어 1', score: 0, clearedCount: 0 }]);
    expect((await call('get', '/api/rankings', 2).expect(200)).body.myRank).toBeNull();
    for (const query of ['limit=0', 'limit=51', 'page=-1', 'page=abc']) expect((await guest(`/api/rankings?${query}`).expect(400)).body.code).toBe('BAD_INPUT');
  });
});

describe('likes', () => {
  it('requires login and a matching origin, and toggles idempotently', async () => {
    const [easy] = officialIds('EASY');
    await request(app).put(`/api/stories/${easy}/like`).set('Origin', origin).expect(401);
    await request(app).put(`/api/stories/${easy}/like`).set('Cookie', cookie(1)).expect(403);
    expect((await call('put', `/api/stories/${easy}/like`).expect(200)).body).toEqual({ liked: true, likeCount: 1 });
    expect((await call('put', `/api/stories/${easy}/like`).expect(200)).body).toEqual({ liked: true, likeCount: 1 });
    expect((await call('put', `/api/stories/${easy}/like`, 2).expect(200)).body).toEqual({ liked: true, likeCount: 2 });
    expect(db.prepare('SELECT count(*) count FROM story_likes').get().count).toBe(2);
    expect((await call('get', `/api/stories/${easy}`).expect(200)).body).toMatchObject({ liked: true, likeCount: 2 });
    expect((await guest(`/api/stories/${easy}`).expect(200)).body).toMatchObject({ liked: false, likeCount: 2 });
    expect((await call('delete', `/api/stories/${easy}/like`).expect(200)).body).toEqual({ liked: false, likeCount: 1 });
    expect((await call('delete', `/api/stories/${easy}/like`).expect(200)).body).toEqual({ liked: false, likeCount: 1 });
    expect((await call('get', `/api/stories/${easy}`).expect(200)).body.liked).toBe(false);
  });

  it('rejects liking own, hidden, or missing stories without changing data', async () => {
    const mine = communityStory(1);
    const hidden = communityStory(2, 'PRIVATE');
    expect((await call('put', `/api/stories/${mine}/like`).expect(403)).body.code).toBe('FORBIDDEN');
    expect((await call('put', `/api/stories/${mine}/like`, 2).expect(200)).body.likeCount).toBe(1);
    await call('put', `/api/stories/${hidden}/like`).expect(404);
    await call('put', '/api/stories/9999/like').expect(404);
    expect((await call('put', '/api/stories/abc/like').expect(400)).body.code).toBe('BAD_INPUT');
    expect(db.prepare('SELECT user_id,story_id FROM story_likes').all()).toEqual([{ user_id: 2, story_id: mine }]);
    expect((await call('get', '/api/users/me/stories').expect(200)).body.items[0]).toMatchObject({ id: mine, likeCount: 1 });
  });

  it('sorts the public list by like count for the popular order', async () => {
    const [easy1, easy2] = officialIds('EASY');
    const [normal] = officialIds('NORMAL');
    for (const user of [1, 2]) await call('put', `/api/stories/${easy2}/like`, user).expect(200);
    await call('put', `/api/stories/${normal}/like`).expect(200);
    const list = (await guest('/api/stories?type=OFFICIAL&sort=popular').expect(200)).body.items;
    expect(list.slice(0, 2).map((story) => [story.id, story.likeCount])).toEqual([[easy2, 2], [normal, 1]]);
    expect(list.find((story) => story.id === easy1).likeCount).toBe(0);
  });
});

describe('personal history and stats', () => {
  it('requires login and lists only my sessions with status filters and scores', async () => {
    await guest('/api/users/me/history').expect(401);
    await guest('/api/users/me/stats').expect(401);
    const [easy1, easy2] = officialIds('EASY');
    const cleared = await play(1, easy1);
    const retry = (await call('post', `/api/games/${cleared.game.id}/retry`).expect(201)).body;
    const failed = await play(1, easy2, { wrong: 3, clear: false });
    await play(2, easy1);
    const history = (await call('get', '/api/users/me/history').expect(200)).body;
    expect(history.items.map((item) => item.sessionId)).toEqual([failed.game.id, retry.id, cleared.game.id]);
    expect(history.counts).toEqual({ IN_PROGRESS: 1, CLEARED: 1, FAILED: 1 });
    expect(history.meta).toEqual({ page: 1, limit: 10, totalCount: 3, totalPages: 1 });
    expect(history.items.find((item) => item.sessionId === cleared.game.id)).toMatchObject({ status: 'CLEARED', attemptNo: 1, scoreEligible: true, scoreEarned: 100, storyAvailable: true });
    expect(history.items.find((item) => item.sessionId === retry.id)).toMatchObject({ status: 'IN_PROGRESS', attemptNo: 2, scoreEligible: false, scoreEarned: null });
    expect((await call('get', '/api/users/me/history?status=FAILED').expect(200)).body.items.map((item) => item.sessionId)).toEqual([failed.game.id]);
    expect((await call('get', '/api/users/me/history?status=DONE').expect(400)).body.code).toBe('BAD_INPUT');
    expect((await call('get', '/api/users/me/history?limit=1&page=2').expect(200)).body.items.map((item) => item.sessionId)).toEqual([retry.id]);
  });

  it('keeps history for stories that were hidden later', async () => {
    const community = communityStory(2);
    const played = await play(1, community);
    db.prepare("UPDATE stories SET status='DELETED' WHERE id=?").run(community);
    const [item] = (await call('get', '/api/users/me/history').expect(200)).body.items;
    expect(item).toMatchObject({ sessionId: played.game.id, title: '사용자 사건', storyAvailable: false, scoreEarned: null });
  });

  it('computes stats from the database', async () => {
    expect((await call('get', '/api/users/me/stats').expect(200)).body).toEqual({ score: 0, clearedCount: 0, finishedCount: 0, clearRate: null, createdStoryCount: 0, rank: null });
    const [easy1, easy2] = officialIds('EASY');
    const [normal] = officialIds('NORMAL');
    await play(1, easy1); // 첫 도전 성공 100
    const failed = await play(1, easy2, { wrong: 3, clear: false }); // 첫 도전 실패 0
    const retry = (await call('post', `/api/games/${failed.game.id}/retry`).expect(201)).body;
    await answer(retry.id, choices(easy2).find((c) => c.is_correct).id).expect(200); // 재도전 성공: 해결 수에는 포함, 점수 없음
    await play(1, normal, { wrong: 2 }); // 첫 도전 3회 성공 60
    await play(2, easy1); // 다른 사용자 기록은 제외
    communityStory(1);
    communityStory(1, 'DELETED');
    expect((await call('get', '/api/users/me/stats').expect(200)).body).toEqual({
      score: 160, clearedCount: 3, finishedCount: 3, clearRate: 66.7, createdStoryCount: 1, rank: 1,
    });
  });
});
