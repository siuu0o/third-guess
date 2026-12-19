import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { initializeDatabase, openDatabase } from '../src/config/database.js';
import { COOKIE_NAME, ISSUER, AUDIENCE } from '../src/middleware/authenticate.js';

const origin = 'http://localhost:5173';
const secret = 'unit-test-secret-longer-than-32-characters';
const profile = { username: 'detective_1', nickname: '탐정 하나', password: 'long-password-123' };
let db;
let app;

const post = (path, body) => request(app).post(path).set('Origin', origin).send(body);
const patch = (path, body, cookie) => request(app).patch(path).set('Origin', origin).set('Cookie', cookie).send(body);

beforeEach(() => {
  db = initializeDatabase(openDatabase(':memory:'));
  app = createApp(db, { jwtSecret: secret, appOrigin: origin });
});
afterEach(() => db.close());

async function registerAndLogin() {
  await post('/api/auth/register', profile).expect(201);
  const response = await post('/api/auth/login', { username: profile.username, password: profile.password }).expect(200);
  return response.headers['set-cookie'][0];
}

describe('authentication', () => {
  it('registers, hashes password, logs in with an HttpOnly cookie, and restores /me', async () => {
    const registered = await post('/api/auth/register', profile).expect(201);
    expect(registered.body.user).toEqual({ id: 1, username: profile.username, nickname: profile.nickname, createdAt: expect.any(String) });
    const stored = db.prepare('SELECT password_hash FROM users WHERE id=1').get();
    expect(stored.password_hash).not.toContain(profile.password);
    expect(await bcrypt.compare(profile.password, stored.password_hash)).toBe(true);
    const response = await post('/api/auth/login', { username: profile.username, password: profile.password }).expect(200);
    const cookie = response.headers['set-cookie'][0];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\//);
    const token = cookie.split(';')[0].split('=')[1];
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE });
    expect(payload.sub).toBe('1');
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
    expect(me.body.user.nickname).toBe(profile.nickname);
    expect(JSON.stringify(me.body)).not.toContain('password');
  });

  it('rejects duplicate accounts and nicknames without adding a row', async () => {
    await post('/api/auth/register', profile).expect(201);
    expect((await post('/api/auth/register', { ...profile, nickname: '다른 이름' }).expect(409)).body.code).toBe('DUPLICATE_USER');
    expect((await post('/api/auth/register', { ...profile, username: 'another_1' }).expect(409)).body.code).toBe('DUPLICATE_NICKNAME');
    expect(db.prepare('SELECT count(*) count FROM users').get().count).toBe(1);
  });

  it('rejects invalid username, nickname, short and over-72-byte passwords', async () => {
    for (const body of [
      { ...profile, username: 'ABC' }, { ...profile, nickname: ' ' },
      { ...profile, password: 'short' }, { ...profile, password: '한'.repeat(25) },
    ]) expect((await post('/api/auth/register', body).expect(400)).body.code).toBe('BAD_INPUT');
    expect(db.prepare('SELECT count(*) count FROM users').get().count).toBe(0);
    await post('/api/auth/register', { ...profile, password: 'a'.repeat(72) }).expect(201);
    expect((await post('/api/auth/login', { username: profile.username, password: 'a'.repeat(72) + 'b' }).expect(400)).body.code).toBe('BAD_INPUT');
  });

  it('rejects bad credentials, missing cookie, expired and tampered JWT', async () => {
    await post('/api/auth/register', profile).expect(201);
    expect((await post('/api/auth/login', { username: profile.username, password: 'wrong-password' }).expect(401)).body.code).toBe('INVALID_CREDENTIALS');
    expect((await request(app).get('/api/auth/me').expect(401)).body.code).toBe('TOKEN_REQUIRED');
    const expired = jwt.sign({}, secret, { algorithm: 'HS256', subject: '1', issuer: ISSUER, audience: AUDIENCE, expiresIn: -1 });
    const expiredResult = await request(app).get('/api/auth/me').set('Cookie', `${COOKIE_NAME}=${expired}`).expect(401);
    expect(expiredResult.body.code).toBe('TOKEN_EXPIRED');
    const valid = jwt.sign({}, secret, { algorithm: 'HS256', subject: '1', issuer: ISSUER, audience: AUDIENCE, expiresIn: '1h' });
    const tampered = valid.slice(0, -1) + (valid.endsWith('a') ? 'b' : 'a');
    expect((await request(app).get('/api/auth/me').set('Cookie', `${COOKIE_NAME}=${tampered}`).expect(401)).body.code).toBe('INVALID_TOKEN');
  });

  it('updates nickname, rejects duplicate nickname, and changes password', async () => {
    const cookie = await registerAndLogin();
    const updated = await patch('/api/auth/me', { nickname: '새 탐정' }, cookie).expect(200);
    expect(updated.body.user.nickname).toBe('새 탐정');
    await post('/api/auth/register', { username: 'another_1', nickname: '다른 탐정', password: 'other-password' }).expect(201);
    expect((await patch('/api/auth/me', { nickname: '다른 탐정' }, cookie).expect(409)).body.code).toBe('DUPLICATE_NICKNAME');
    expect((await patch('/api/auth/password', { currentPassword: 'incorrect', newPassword: 'new-password-123' }, cookie).expect(401)).body.code).toBe('INVALID_CREDENTIALS');
    const changed = await patch('/api/auth/password', { currentPassword: profile.password, newPassword: 'new-password-123' }, cookie).expect(204);
    expect(changed.headers['set-cookie'][0]).toMatch(/Expires=/);
    await post('/api/auth/login', { username: profile.username, password: profile.password }).expect(401);
    await post('/api/auth/login', { username: profile.username, password: 'new-password-123' }).expect(200);
  });

  it('logs out by clearing the cookie and rejects missing or foreign Origin', async () => {
    const cookie = await registerAndLogin();
    const logout = await request(app).post('/api/auth/logout').set('Origin', origin).set('Cookie', cookie).expect(204);
    expect(logout.headers['set-cookie'][0]).toMatch(/Expires=/);
    await request(app).post('/api/auth/logout').expect(403);
    await request(app).patch('/api/auth/me').set('Cookie', cookie).set('Origin', 'https://other.example').send({ nickname: '침입' }).expect(403);
    expect(db.prepare('SELECT nickname FROM users WHERE id=1').get().nickname).toBe(profile.nickname);
  });

  it('rate limits repeated login requests', async () => {
    for (let i = 0; i < 20; i++) await post('/api/auth/login', { username: 'nobody', password: 'wrong-password' }).expect(401);
    expect((await post('/api/auth/login', { username: 'nobody', password: 'wrong-password' }).expect(429)).body.code).toBe('RATE_LIMITED');
  });

  it('rejects default JWT secret in production', () => {
    expect(() => createApp(db, { nodeEnv: 'production', jwtSecret: 'replace-with-random-secret' })).toThrow(/JWT_SECRET/);
  });

  it('sets Secure on production auth cookies', async () => {
    app = createApp(db, { jwtSecret: secret, appOrigin: origin, nodeEnv: 'production' });
    await post('/api/auth/register', profile).expect(201);
    const response = await post('/api/auth/login', { username: profile.username, password: profile.password }).expect(200);
    expect(response.headers['set-cookie'][0]).toMatch(/Secure/);
    expect(response.headers['content-security-policy']).toMatch(/upgrade-insecure-requests/);
  });

  it('omits Secure and HTTPS upgrades for an HTTP-only production deployment', async () => {
    app = createApp(db, { jwtSecret: secret, appOrigin: origin, nodeEnv: 'production', useHttps: false });
    await post('/api/auth/register', profile).expect(201);
    const response = await post('/api/auth/login', { username: profile.username, password: profile.password }).expect(200);
    expect(response.headers['set-cookie'][0]).not.toMatch(/Secure/);
    expect(response.headers['content-security-policy']).not.toMatch(/upgrade-insecure-requests/);
    expect(response.headers['strict-transport-security']).toBeUndefined();
    await request(app).get('/api/auth/me').set('Cookie', response.headers['set-cookie'][0]).expect(200);
  });
});
