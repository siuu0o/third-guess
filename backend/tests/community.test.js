import { randomUUID } from 'node:crypto';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { initializeDatabase, openDatabase } from '../src/config/database.js';
import { COOKIE_NAME, ISSUER, AUDIENCE } from '../src/middleware/authenticate.js';
import { seedOfficialStories } from '../src/services/officialSeed.js';
import { readFileSync } from 'node:fs';

const secret = 'community-tests-secret-longer-than-32-characters';
const origin = 'http://localhost:5173';
let db;
let app;
const cookie = (id) => `${COOKIE_NAME}=${jwt.sign({}, secret, { algorithm: 'HS256', subject: String(id), issuer: ISSUER, audience: AUDIENCE, expiresIn: '1h' })}`;
const call = (method, path, user = 1) => request(app)[method](path).set('Origin', origin).set('Cookie', cookie(user));
const body = () => ({ title: '닫힌 온실의 불빛', category: 'MYSTERY', difficulty: 'NORMAL',
  description: '관리인이 없는 온실에서 새벽마다 불빛이 켜졌다. 전기 기록에는 사용량이 없었다.', question: '불빛은 어디에서 왔을까?',
  cluePolicy: { initial: 2, afterFirstWrong: 1, afterSecondWrong: 1 },
  clues: [1, 2, 3, 4].map((i) => ({ title: `관찰 ${i}`, content: `유리와 외부 조명을 비교한 기록 ${i}` })),
  choices: ['근처 간판의 반사', '숨은 발전기', '관리인의 손전등', '도시 가로등', '달빛', '도난 경보기'], correctChoiceIndex: 0,
  explanation: '근처 간판의 빛이 온실 유리에 반사되어 내부 조명처럼 보였다.' });
const draft = async (data = body()) => (await call('post', '/api/stories').send(data).expect(201)).body.id;
const publish = async (id) => call('patch', `/api/stories/${id}/status`).send({ status: 'PUBLISHED' }).expect(200);

beforeEach(() => {
  db = initializeDatabase(openDatabase(':memory:'));
  const insert = db.prepare('INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)');
  insert.run('author', '작가', 'hash', '2026-01-01', '2026-01-01');
  insert.run('player', '플레이어', 'hash', '2026-01-01', '2026-01-01');
  app = createApp(db, { jwtSecret: secret, appOrigin: origin });
});
afterEach(() => db.close());

describe('community stories', () => {
  it('requires authentication and rejects server-managed fields and foreign origin', async () => {
    await request(app).post('/api/stories').set('Origin', origin).send(body()).expect(401);
    await call('post', '/api/stories').send({ ...body(), authorId: 2 }).expect(400);
    await request(app).post('/api/stories').set('Cookie', cookie(1)).send(body()).expect(403);
    expect(db.prepare('SELECT count(*) count FROM stories').get().count).toBe(0);
  });

  it('saves a title-only draft, rejects incomplete publication, and physically removes an unused draft', async () => {
    const id = await draft({ title: '메모' });
    expect((await call('get', `/api/stories/${id}/edit`).expect(200)).body.status).toBe('DRAFT');
    await request(app).get(`/api/stories/${id}`).expect(404);
    await call('patch', `/api/stories/${id}/status`).send({ status: 'PUBLISHED' }).expect(400);
    await call('delete', `/api/stories/${id}`).expect(204);
    expect(db.prepare('SELECT count(*) count FROM stories').get().count).toBe(0);
  });

  it('preserves partially written clues and choices in a draft', async () => {
    const id = await draft({ title: '중간 저장', clues: [{ title: '', content: '본문 초안' }, { title: '', content: '' }], choices: ['', '', '초안 선택지'] });
    const saved = (await call('get', `/api/stories/${id}/edit`).expect(200)).body;
    expect(saved.clues).toEqual([{ title: '', content: '본문 초안' }, { title: '', content: '' }]);
    expect(saved.choices).toEqual(['', '', '초안 선택지']);
  });

  it('rejects invalid choices, clues, policy, category and difficulty before publishing', async () => {
    const cases = [
      { choices: body().choices.slice(0, 5) }, { choices: ['same', 'same', 'b', 'c', 'd', 'e'] },
      { correctChoiceIndex: null }, { correctChoiceIndex: 6 }, { clues: body().clues.slice(0, 2) },
      { clues: [{ title: 'same', content: 'a' }, { title: 'same', content: 'b' }, ...body().clues.slice(2)] },
      { cluePolicy: { initial: 3, afterFirstWrong: 2, afterSecondWrong: 2 } },
      { category: 'FAKE' }, { difficulty: 'FAKE' }, { description: 'short' },
    ];
    for (const patch of cases) {
      const id = await draft({ ...body(), ...patch }).catch(() => null);
      if (id) await call('patch', `/api/stories/${id}/status`).send({ status: 'PUBLISHED' }).expect(400);
    }
    expect(db.prepare("SELECT count(*) count FROM stories WHERE status='PUBLISHED'").get().count).toBe(0);
  });

  it('rejects malformed drafts and protects official stories from member writes', async () => {
    for (const patch of [{ correctChoiceIndex: 6 }, { category: 'FAKE' }, { difficulty: 'FAKE' }, { authorId: 2 },
      { clues: [{ title: 'duplicate', content: 'a' }, { title: 'duplicate', content: 'b' }] }]) {
      await call('post', '/api/stories').send({ ...body(), ...patch }).expect(400);
    }
    const official = JSON.parse(readFileSync(new URL('../database/officialStories.json', import.meta.url), 'utf8'));
    seedOfficialStories(db, official);
    await call('get', '/api/stories/1/edit').expect(403);
    await call('put', '/api/stories/1').send(body()).expect(403);
    await call('delete', '/api/stories/1').expect(403);
  });

  it('keeps private stories invisible and permits author republishing', async () => {
    const id = await draft();
    await publish(id);
    await call('patch', `/api/stories/${id}/status`).send({ status: 'PRIVATE' }).expect(200);
    await request(app).get(`/api/stories/${id}`).expect(404);
    expect((await request(app).get('/api/stories?type=COMMUNITY').expect(200)).body.meta.totalCount).toBe(0);
    await call('get', `/api/stories/${id}/edit`, 2).expect(403);
    await call('get', `/api/stories/${id}/edit`).expect(200);
    await call('patch', `/api/stories/${id}/status`).send({ status: 'PUBLISHED' }).expect(200);
    await request(app).get(`/api/stories/${id}`).expect(200);
  });

  it('publishes and gives only the author the secret editor view', async () => {
    const id = await draft();
    await publish(id);
    const list = (await request(app).get('/api/stories?type=COMMUNITY').expect(200)).body;
    expect(list.meta.totalCount).toBe(1);
    const publicStory = (await request(app).get(`/api/stories/${id}`).expect(200)).body;
    expect(publicStory.author).toBe('작가');
    expect(publicStory.isAuthor).toBe(false);
    expect((await call('get', `/api/stories/${id}`).expect(200)).body.isAuthor).toBe(true);
    expect(publicStory.clues).toHaveLength(4);
    for (const secretText of [...body().clues.map((c) => c.content), body().explanation]) expect(JSON.stringify(publicStory)).not.toContain(secretText);
    expect((await call('get', `/api/stories/${id}/edit`).expect(200)).body.correctChoiceIndex).toBe(0);
    await call('get', `/api/stories/${id}/edit`, 2).expect(403);
    await call('put', `/api/stories/${id}`, 2).send(body()).expect(403);
    await call('delete', `/api/stories/${id}`, 2).expect(403);
    expect((await call('get', '/api/users/me/stories').expect(200)).body.items).toHaveLength(1);
    expect((await call('get', '/api/users/me/stories', 2).expect(200)).body.items).toHaveLength(0);
  });

  it('replaces an unused story atomically and rolls back when a child insert fails', async () => {
    const id = await draft();
    const next = { ...body(), title: '수정된 제목' };
    await call('put', `/api/stories/${id}`).send(next).expect(200);
    expect((await call('get', `/api/stories/${id}/edit`).expect(200)).body.title).toBe('수정된 제목');
    db.exec("CREATE TRIGGER fail_community_choice BEFORE INSERT ON choices BEGIN SELECT RAISE(ABORT,'forced'); END;");
    await call('put', `/api/stories/${id}`).send({ ...next, title: '롤백 대상' }).expect(500);
    const restored = (await call('get', `/api/stories/${id}/edit`).expect(200)).body;
    expect(restored.title).toBe('수정된 제목');
    expect(restored.clues).toHaveLength(4);
    expect(restored.choices).toHaveLength(6);
  });

  it('lets player B finish author A story, then locks content and preserves records on soft delete', async () => {
    const id = await draft();
    await publish(id);
    await call('post', '/api/games').send({ storyId: id }).expect(403);
    const game = (await call('post', '/api/games', 2).send({ storyId: id }).expect(201)).body;
    expect(JSON.stringify(game)).not.toContain(body().explanation);
    const clueId = game.story.clues[2].id;
    await call('put', `/api/games/${game.id}/clues/${clueId}`, 2).expect(200);
    const choiceId = db.prepare('SELECT id FROM choices WHERE story_id=? AND is_correct=1').get(id).id;
    await call('post', `/api/games/${game.id}/answers`, 2).send({ choiceId, requestId: randomUUID() }).expect(200);
    const result = (await call('get', `/api/games/${game.id}/result`, 2).expect(200)).body;
    expect(JSON.stringify(result)).toContain(body().explanation);
    expect(db.prepare('SELECT count(*) count FROM score_records').get().count).toBe(0);
    expect((await call('put', `/api/stories/${id}`).send({ ...body(), title: '변경 시도' }).expect(409)).body.code).toBe('STORY_LOCKED');
    await call('patch', `/api/stories/${id}/status`).send({ status: 'PRIVATE' }).expect(200);
    await request(app).get(`/api/stories/${id}`).expect(404);
    await call('post', '/api/games', 2).send({ storyId: id }).expect(404);
    await call('get', `/api/games/${game.id}/result`, 2).expect(200);
    await call('delete', `/api/stories/${id}`).expect(204);
    expect(db.prepare('SELECT status FROM stories WHERE id=?').get(id).status).toBe('DELETED');
    expect(db.prepare('SELECT count(*) count FROM game_sessions WHERE story_id=?').get(id).count).toBe(1);
  });
});
