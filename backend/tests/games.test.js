import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { initializeDatabase, openDatabase } from '../src/config/database.js';
import { seedOfficialStories } from '../src/services/officialSeed.js';
import { COOKIE_NAME, ISSUER, AUDIENCE } from '../src/middleware/authenticate.js';

const stories = JSON.parse(readFileSync(new URL('../database/officialStories.json', import.meta.url), 'utf8'));
const secret = 'game-tests-secret-longer-than-32-characters';
const origin = 'http://localhost:5173';
let db;
let app;
const cookie = (id) => `${COOKIE_NAME}=${jwt.sign({}, secret, { algorithm: 'HS256', subject: String(id), issuer: ISSUER, audience: AUDIENCE, expiresIn: '1h' })}`;
const post = (path, body, user = 1) => request(app).post(path).set('Origin', origin).set('Cookie', cookie(user)).send(body);
const put = (path, user = 1) => request(app).put(path).set('Origin', origin).set('Cookie', cookie(user));
const get = (path, user = 1) => request(app).get(path).set('Cookie', cookie(user));
const start = async (storyId = 1) => (await post('/api/games', { storyId }).expect(201)).body;
const choices = (storyId) => db.prepare('SELECT id,is_correct FROM choices WHERE story_id=? ORDER BY display_order').all(storyId);
const clues = (storyId) => db.prepare('SELECT id,content FROM clues WHERE story_id=? ORDER BY display_order').all(storyId);
const answer = (sessionId, choiceId, requestId = randomUUID()) => post(`/api/games/${sessionId}/answers`, { choiceId, requestId });

beforeEach(() => {
  db = initializeDatabase(openDatabase(':memory:'));
  seedOfficialStories(db, stories);
  db.prepare("INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)").run('player_a','플레이어 A','hash','2026-01-01','2026-01-01');
  db.prepare("INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)").run('player_b','플레이어 B','hash','2026-01-01','2026-01-01');
  app = createApp(db, { jwtSecret: secret, appOrigin: origin });
});
afterEach(() => db.close());

describe('game engine', () => {
  it('requires login, starts once, restores the active session, and hides secrets', async () => {
    await request(app).post('/api/games').set('Origin', origin).send({ storyId: 3 }).expect(401);
    const game = await start(3);
    expect(game.status).toBe('IN_PROGRESS');
    expect(game.attemptsUsed).toBe(0);
    expect(game.remainingAttempts).toBe(3);
    expect(game.cluePolicy).toEqual(stories[2].cluePolicy);
    expect(game.remainingClueUnlocks).toBe(2);
    expect(game.story.choices).toHaveLength(6);
    expect(game.story.clues).toHaveLength(6);
    const json = JSON.stringify(game);
    expect(json).not.toContain(stories[2].explanation);
    for (const clue of stories[2].clues) expect(json).not.toContain(clue.content);
    expect(json).not.toContain('is_correct');
    expect((await post('/api/games', { storyId: 3 }).expect(200)).body.id).toBe(game.id);
    expect((await get(`/api/games/${game.id}`).expect(200)).body.id).toBe(game.id);
    expect(db.prepare('SELECT count(*) count FROM game_sessions').get().count).toBe(1);
    await get(`/api/games/${game.id}`, 2).expect(403);
    await answer(game.id, choices(3)[0].id, randomUUID()).set('Cookie', cookie(2)).expect(403);
  });

  it('unlocks chosen clues only, charges once, and enforces the initial limit and ownership', async () => {
    const game = await start(3);
    const list = clues(3);
    const first = await put(`/api/games/${game.id}/clues/${list[4].id}`).expect(200);
    expect(first.body.clue.content).toBe(list[4].content);
    expect(first.body.remainingClueUnlocks).toBe(1);
    await put(`/api/games/${game.id}/clues/${list[1].id}`).expect(200);
    expect((await put(`/api/games/${game.id}/clues/${list[0].id}`).expect(409)).body.code).toBe('CLUE_LIMIT_REACHED');
    expect((await put(`/api/games/${game.id}/clues/${list[4].id}`).expect(200)).body.remainingClueUnlocks).toBe(0);
    expect((await put(`/api/games/${game.id}/clues/${clues(1)[0].id}`).expect(400)).body.code).toBe('INVALID_CLUE');
    await put(`/api/games/${game.id}/clues/9999`).expect(404);
    await put(`/api/games/${game.id}/clues/${list[0].id}`, 2).expect(403);
    const restored = (await get(`/api/games/${game.id}`).expect(200)).body;
    expect(restored.story.clues.filter((c) => c.unlocked)).toHaveLength(2);
    expect(restored.story.clues.find((c) => c.id === list[0].id).content).toBeUndefined();
    expect(db.prepare('SELECT count(*) count FROM clue_unlocks').get().count).toBe(2);
  });

  it('grants per-story wrong-answer bonuses and carries unused clues forward', async () => {
    const normal = await start(3);
    const wrong = choices(3).filter((c) => !c.is_correct);
    await put(`/api/games/${normal.id}/clues/${clues(3)[0].id}`).expect(200);
    const one = (await answer(normal.id, wrong[0].id).expect(200)).body;
    expect(one).toMatchObject({ status: 'IN_PROGRESS', attemptsUsed: 1, clueLimit: 4, additionalClueUnlocks: 2, remainingClueUnlocks: 3 });
    const two = (await answer(normal.id, wrong[1].id).expect(200)).body;
    expect(two).toMatchObject({ attemptsUsed: 2, clueLimit: 6, additionalClueUnlocks: 2, remainingClueUnlocks: 5 });
    const hard = await start(6);
    expect(hard.cluePolicy).toEqual({ initial: 2, afterFirstWrong: 1, afterSecondWrong: 2 });
    const hardWrong = choices(6).find((c) => !c.is_correct);
    expect((await answer(hard.id, hardWrong.id).expect(200)).body).toMatchObject({ clueLimit: 3, additionalClueUnlocks: 1, remainingClueUnlocks: 3 });
  });

  it('rejects invalid choices, duplicate choice, and conflicting request IDs without spending attempts', async () => {
    const game = await start(3);
    const wrong = choices(3).filter((c) => !c.is_correct);
    await answer(game.id, choices(1)[0].id).expect(400);
    const requestId = randomUUID();
    const first = (await answer(game.id, wrong[0].id, requestId).expect(200)).body;
    expect((await answer(game.id, wrong[0].id, requestId).expect(200)).body).toEqual(first);
    expect((await answer(game.id, wrong[1].id, requestId).expect(409)).body.code).toBe('REQUEST_ID_CONFLICT');
    expect((await answer(game.id, wrong[0].id).expect(409)).body.code).toBe('DUPLICATE_ANSWER');
    expect((await get(`/api/games/${game.id}`).expect(200)).body.attemptsUsed).toBe(1);
    expect(db.prepare('SELECT count(*) count FROM answer_attempts').get().count).toBe(1);
  });

  it('clears on the first correct answer and reveals full results only after ending', async () => {
    const game = await start(3);
    await get(`/api/games/${game.id}/result`).expect(409);
    const correct = choices(3).find((c) => c.is_correct);
    // 공식 NORMAL 첫 도전 1회 성공: 100 × 1.5 = 150
    expect((await answer(game.id, correct.id).expect(200)).body).toMatchObject({ status: 'CLEARED', attemptsUsed: 1, remainingAttempts: 0, remainingClueUnlocks: 0, additionalClueUnlocks: 0, scoreEarned: 150 });
    const result = (await get(`/api/games/${game.id}/result`).expect(200)).body;
    expect(result.correctChoiceId).toBe(correct.id);
    expect(result.explanation).toBe(stories[2].explanation);
    expect(result.clues).toHaveLength(6);
    expect(result.answerAttempts).toHaveLength(1);
    expect(result.answerAttempts[0].isCorrect).toBe(true);
    expect(result.usedClueCount).toBe(0);
    expect(result.durationSeconds).toBeGreaterThanOrEqual(0);
    await answer(game.id, choices(3).find((c) => !c.is_correct).id).expect(409);
    await put(`/api/games/${game.id}/clues/${clues(3)[0].id}`).expect(409);
    expect(result.scoreEarned).toBe(150);
    expect(db.prepare('SELECT user_id,story_id,session_id,score FROM score_records').all()).toEqual([{ user_id: 1, story_id: 3, session_id: game.id, score: 150 }]);
  });

  it('supports second and third attempt successes', async () => {
    const second = await start(1);
    const c1 = choices(1);
    await answer(second.id, c1.find((c) => !c.is_correct).id).expect(200);
    expect((await answer(second.id, c1.find((c) => c.is_correct).id).expect(200)).body).toMatchObject({ status: 'CLEARED', attemptsUsed: 2 });
    const third = await start(2);
    const c2 = choices(2);
    for (const choice of c2.filter((c) => !c.is_correct).slice(0, 2)) await answer(third.id, choice.id).expect(200);
    expect((await answer(third.id, c2.find((c) => c.is_correct).id).expect(200)).body).toMatchObject({ status: 'CLEARED', attemptsUsed: 3 });
  });

  it('fails on three wrong answers and blocks further changes', async () => {
    const game = await start(3);
    const wrong = choices(3).filter((c) => !c.is_correct);
    for (const choice of wrong.slice(0, 2)) await answer(game.id, choice.id).expect(200);
    expect((await answer(game.id, wrong[2].id).expect(200)).body).toMatchObject({ status: 'FAILED', attemptsUsed: 3, remainingAttempts: 0, remainingClueUnlocks: 0 });
    await answer(game.id, wrong[3].id).expect(409);
    await put(`/api/games/${game.id}/clues/${clues(3)[0].id}`).expect(409);
    const result = (await get(`/api/games/${game.id}/result`).expect(200)).body;
    expect(result.answerAttempts).toHaveLength(3);
    expect(result.clues).toHaveLength(6);
    expect(result.correctChoiceContent).toBe(stories[2].choices[stories[2].correctChoiceIndex]);
  });

  it('requires explicit retry and keeps old results and new clue budget separate', async () => {
    const game = await start(3);
    await put(`/api/games/${game.id}/clues/${clues(3)[0].id}`).expect(200);
    await answer(game.id, choices(3).find((c) => c.is_correct).id).expect(200);
    expect((await post('/api/games', { storyId: 3 }).expect(409)).body.code).toBe('RETRY_REQUIRED');
    const next = (await post(`/api/games/${game.id}/retry`, {}).expect(201)).body;
    expect(next.attemptNo).toBe(2);
    expect(next.remainingClueUnlocks).toBe(2);
    expect(next.story.clues.every((c) => !c.unlocked)).toBe(true);
    expect((await post(`/api/games/${game.id}/retry`, {}).expect(200)).body.id).toBe(next.id);
    expect((await get(`/api/games/${game.id}/result`).expect(200)).body.status).toBe('CLEARED');
    await answer(next.id, choices(3).find((c) => c.is_correct).id).expect(200);
    const retried = (await get(`/api/games/${next.id}/result`).expect(200)).body;
    expect(retried).toMatchObject({ scoreEligible: false, scoreEarned: null });
    // 점수는 첫 도전의 1건만 남고 재도전은 기록하지 않는다
    expect(db.prepare('SELECT session_id FROM score_records').all()).toEqual([{ session_id: game.id }]);
  });

  it('preserves active sessions when a story becomes private but blocks new starts', async () => {
    const game = await start(3);
    db.prepare("UPDATE stories SET status='PRIVATE' WHERE id=3").run();
    expect((await post('/api/games', { storyId: 3 }).expect(200)).body.id).toBe(game.id);
    await get(`/api/games/${game.id}`).expect(200);
    await answer(game.id, choices(3).find((c) => c.is_correct).id).expect(200);
    await get(`/api/games/${game.id}/result`).expect(200);
    await post('/api/games', { storyId: 3 }, 2).expect(404);
    await post(`/api/games/${game.id}/retry`, {}).expect(409);
  });

  it('rolls back session changes when attempt storage fails', async () => {
    const game = await start(3);
    db.exec("CREATE TRIGGER fail_attempt BEFORE INSERT ON answer_attempts BEGIN SELECT RAISE(ABORT,'forced'); END;");
    await answer(game.id, choices(3).find((c) => !c.is_correct).id).expect(500);
    expect(db.prepare('SELECT attempts_used,status FROM game_sessions WHERE id=?').get(game.id)).toEqual({ attempts_used: 0, status: 'IN_PROGRESS' });
    expect(db.prepare('SELECT count(*) count FROM answer_attempts').get().count).toBe(0);
  });

  it('rolls back a failed clue insert without spending a clue opportunity', async () => {
    const game = await start(3);
    db.exec("CREATE TRIGGER fail_unlock BEFORE INSERT ON clue_unlocks BEGIN SELECT RAISE(ABORT,'forced'); END;");
    await put(`/api/games/${game.id}/clues/${clues(3)[0].id}`).expect(500);
    const restored = (await get(`/api/games/${game.id}`).expect(200)).body;
    expect(restored.remainingClueUnlocks).toBe(2);
    expect(restored.story.clues.every((clue) => !clue.unlocked)).toBe(true);
    expect(db.prepare('SELECT count(*) count FROM clue_unlocks').get().count).toBe(0);
  });

  it('serializes concurrent unlocks and submissions within limits', async () => {
    const game = await start(3);
    const unlocks = await Promise.all(clues(3).slice(0, 3).map((clue) => put(`/api/games/${game.id}/clues/${clue.id}`)));
    expect(unlocks.filter((result) => result.status === 200)).toHaveLength(2);
    expect(unlocks.filter((result) => result.status === 409)).toHaveLength(1);
    expect(db.prepare('SELECT count(*) count FROM clue_unlocks').get().count).toBe(2);
    const repeated = await Promise.all([0, 1].map(() => put(`/api/games/${game.id}/clues/${clues(3)[0].id}`)));
    expect(repeated.every((result) => result.status === 200)).toBe(true);
    expect(db.prepare('SELECT count(*) count FROM clue_unlocks').get().count).toBe(2);
    const submissions = await Promise.all(choices(3).filter((c) => !c.is_correct).slice(0, 4).map((choice) => answer(game.id, choice.id)));
    expect(submissions.filter((result) => result.status === 200)).toHaveLength(3);
    expect(submissions.filter((result) => result.status === 409)).toHaveLength(1);
    expect(db.prepare('SELECT count(*) count FROM answer_attempts').get().count).toBe(3);
    expect(db.prepare('SELECT status FROM game_sessions WHERE id=?').get(game.id).status).toBe('FAILED');
  });
});
