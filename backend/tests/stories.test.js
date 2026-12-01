import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { initializeDatabase, openDatabase } from '../src/config/database.js';
import { seedOfficialStories } from '../src/services/officialSeed.js';
import { COOKIE_NAME, ISSUER, AUDIENCE } from '../src/middleware/authenticate.js';

const stories = JSON.parse(readFileSync(new URL('../database/officialStories.json', import.meta.url), 'utf8'));
const secret = 'story-test-secret-longer-than-32-characters';
let db;
let app;

beforeEach(() => {
  db = initializeDatabase(openDatabase(':memory:'));
  app = createApp(db, { jwtSecret: secret });
});
afterEach(() => db.close());

describe('official story seed', () => {
  it('inserts eight original stories with the expected difficulty balance and valid choices/policies', () => {
    expect(stories).toHaveLength(8);
    expect(seedOfficialStories(db, stories)).toBe(8);
    expect(db.prepare("SELECT difficulty,count(*) count FROM stories WHERE type='OFFICIAL' GROUP BY difficulty").all())
      .toEqual(expect.arrayContaining(['EASY','NORMAL','HARD','EXPERT'].map((difficulty) => ({ difficulty, count: 2 }))));
    expect(db.prepare('SELECT count(*) count FROM clues').get().count).toBe(60);
    expect(db.prepare('SELECT count(*) count FROM choices').get().count).toBe(48);
    for (const story of db.prepare('SELECT id,difficulty,initial_clue_limit i,first_wrong_clue_bonus a,second_wrong_clue_bonus b FROM stories').all()) {
      const n = db.prepare('SELECT count(*) count FROM clues WHERE story_id=?').get(story.id).count;
      expect(story.i).toBeGreaterThanOrEqual(1);
      expect(story.i).toBeLessThan(n);
      expect(story.i + story.a + story.b).toBeLessThanOrEqual(n);
      expect(db.prepare('SELECT count(*) count FROM choices WHERE story_id=? AND is_correct=1').get(story.id).count).toBe(1);
      expect(db.prepare('SELECT count(*) count FROM choices WHERE story_id=?').get(story.id).count).toBe(6);
    }
    expect(new Set(db.prepare("SELECT initial_clue_limit||'-'||first_wrong_clue_bonus||'-'||second_wrong_clue_bonus policy FROM stories WHERE difficulty='HARD'").all().map((r) => r.policy)).size).toBe(2);
  });

  it('is idempotent and preserves existing user data', () => {
    db.prepare("INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES ('someone','누군가','hash','2026-01-01','2026-01-01')").run();
    expect(seedOfficialStories(db, stories)).toBe(8);
    expect(seedOfficialStories(db, stories)).toBe(0);
    expect(db.prepare('SELECT count(*) count FROM stories').get().count).toBe(8);
    expect(db.prepare('SELECT count(*) count FROM users').get().count).toBe(1);
  });

  it('rolls back the entire seed on a mid-transaction failure', () => {
    db.exec("CREATE TRIGGER fail_choice BEFORE INSERT ON choices BEGIN SELECT RAISE(ABORT,'forced'); END;");
    expect(() => seedOfficialStories(db, stories)).toThrow();
    expect(db.prepare('SELECT count(*) count FROM stories').get().count).toBe(0);
    expect(db.prepare('SELECT count(*) count FROM clues').get().count).toBe(0);
  });
});

describe('public story API', () => {
  beforeEach(() => seedOfficialStories(db, stories));

  it('lists published stories for guests with public fields only', async () => {
    const response = await request(app).get('/api/stories?type=OFFICIAL').expect(200);
    expect(response.body.meta).toEqual({ page: 1, limit: 12, totalCount: 8, totalPages: 1 });
    expect(response.body.items).toHaveLength(8);
    const item = response.body.items[0];
    expect(item).toEqual({ id: expect.any(Number), title: expect.any(String), type: 'OFFICIAL', author: 'THE THIRD GUESS',
      difficulty: expect.any(String), category: expect.any(String), thumbnail: null, likeCount: 0,
      clearRate: null, playCount: 0, publishedAt: expect.any(String), liked: false, progressStatus: 'NOT_STARTED' });
    const json = JSON.stringify(response.body);
    for (const story of stories) {
      expect(json).not.toContain(story.explanation);
      expect(json).not.toContain(story.choices[story.correctChoiceIndex]);
      for (const clue of story.clues) expect(json).not.toContain(clue.content);
    }
  });

  it('returns basic detail with all clue titles but no content, answer, choices, or explanation', async () => {
    const id = db.prepare("SELECT id FROM stories WHERE title='마지막 방송'").get().id;
    const response = await request(app).get(`/api/stories/${id}`).expect(200);
    expect(response.body.title).toBe('마지막 방송');
    expect(response.body.description).toBe(stories[2].description);
    expect(response.body.clues).toHaveLength(6);
    expect(response.body.cluePolicy).toEqual(stories[2].cluePolicy);
    expect(Object.keys(response.body.clues[0]).sort()).toEqual(['id','title']);
    const json = JSON.stringify(response.body);
    expect(json).not.toContain(stories[2].explanation);
    for (const choice of stories[2].choices) expect(json).not.toContain(choice);
    for (const clue of stories[2].clues) expect(json).not.toContain(clue.content);
    expect(json).not.toContain('correctChoiceIndex');
  });

  it('filters by difficulty, category, title, and pages results', async () => {
    expect((await request(app).get('/api/stories?type=OFFICIAL&difficulty=HARD').expect(200)).body.meta.totalCount).toBe(2);
    expect((await request(app).get('/api/stories?category=LOGIC').expect(200)).body.meta.totalCount).toBe(3);
    const searched = await request(app).get('/api/stories?search=방송').expect(200);
    expect(searched.body.items.map((s) => s.title)).toEqual(['마지막 방송']);
    expect((await request(app).get('/api/stories?search=%25').expect(200)).body.items).toHaveLength(0);
    const paged = await request(app).get('/api/stories?type=OFFICIAL&page=2&limit=3&sort=popular').expect(200);
    expect(paged.body.meta).toEqual({ page: 2, limit: 3, totalCount: 8, totalPages: 3 });
    expect(paged.body.items).toHaveLength(3);
    expect(paged.body.items.map((s) => s.id)).toEqual([5,4,3]);
    await request(app).get('/api/stories?sort=clearRate').expect(200);
  });

  it('returns 400 for bad filters and IDs, 404 for absent or private stories', async () => {
    for (const query of ['page=0','limit=51','sort=secret','difficulty=UNKNOWN','category=UNKNOWN','type=OTHER','search='+ 'a'.repeat(101)]) {
      expect((await request(app).get(`/api/stories?${query}`).expect(400)).body.code).toBe('BAD_INPUT');
    }
    await request(app).get('/api/stories/nope').expect(400);
    await request(app).get('/api/stories/9999').expect(404);
    db.prepare("UPDATE stories SET status='PRIVATE' WHERE id=1").run();
    await request(app).get('/api/stories/1').expect(404);
  });

  it('uses optional auth for personal flags and rejects invalid cookies', async () => {
    db.prepare("INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES ('reader_1','독자','hash','2026-01-01','2026-01-01')").run();
    db.prepare("INSERT INTO story_likes (user_id,story_id,created_at) VALUES (1,1,'2026-01-01')").run();
    db.prepare("INSERT INTO game_sessions (user_id,story_id,attempt_no,attempts_used,status,started_at) VALUES (1,1,1,0,'IN_PROGRESS','2026-01-01')").run();
    const token = jwt.sign({}, secret, { algorithm: 'HS256', subject: '1', issuer: ISSUER, audience: AUDIENCE, expiresIn: '1h' });
    const response = await request(app).get('/api/stories?type=OFFICIAL').set('Cookie', `${COOKIE_NAME}=${token}`).expect(200);
    const liked = response.body.items.find((story) => story.id === 1);
    expect(liked.liked).toBe(true);
    expect(liked.progressStatus).toBe('IN_PROGRESS');
    const guest = await request(app).get('/api/stories?type=OFFICIAL').expect(200);
    expect(guest.body.items.find((story) => story.id === 1).liked).toBe(false);
    expect((await request(app).get('/api/stories').set('Cookie', `${COOKIE_NAME}=invalid`).expect(401)).body.code).toBe('INVALID_TOKEN');
  });
});
