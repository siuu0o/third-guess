import bcrypt from 'bcrypt';
import { HttpError, badInput } from '../utils/httpError.js';

const USERNAME = /^[a-z0-9_]{4,24}$/;
const isUniqueConstraint = (error) => error?.code === 'ERR_SQLITE_ERROR' && error.errcode === 2067;

export function validateUsername(username) {
  if (typeof username !== 'string' || !USERNAME.test(username)) throw badInput();
  return username;
}

export function validateNickname(nickname) {
  if (typeof nickname !== 'string') throw badInput();
  const value = nickname.trim();
  if (value.length < 2 || value.length > 24 || /[\u0000-\u001f<>]/.test(value)) throw badInput();
  return value;
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) throw badInput();
  return password;
}

export function publicUser(row) {
  return { id: row.id, username: row.username, nickname: row.nickname, createdAt: row.created_at };
}

export async function register(db, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badInput();
  const username = validateUsername(body.username);
  const nickname = validateNickname(body.nickname);
  const password = validatePassword(body.password);
  const exists = db.prepare('SELECT username, nickname FROM users WHERE username = ? OR nickname = ?').all(username, nickname);
  if (exists.some((row) => row.username === username)) throw new HttpError(409, 'DUPLICATE_USER', '이미 사용 중인 아이디입니다.');
  if (exists.some((row) => row.nickname === nickname)) throw new HttpError(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
  const hash = await bcrypt.hash(password, 12);
  const now = new Date().toISOString();
  try {
    const info = db.prepare('INSERT INTO users (username,nickname,password_hash,created_at,updated_at) VALUES (?,?,?,?,?)').run(username, nickname, hash, now, now);
    return publicUser(db.prepare('SELECT id,username,nickname,created_at FROM users WHERE id=?').get(info.lastInsertRowid));
  } catch (error) {
    if (isUniqueConstraint(error)) {
      const name = db.prepare('SELECT username,nickname FROM users WHERE username=? OR nickname=?').all(username, nickname);
      throw name.some((row) => row.username === username)
        ? new HttpError(409, 'DUPLICATE_USER', '이미 사용 중인 아이디입니다.')
        : new HttpError(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
    }
    throw error;
  }
}

export async function login(db, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.username !== 'string' || typeof body.password !== 'string') throw badInput();
  validatePassword(body.password);
  const row = db.prepare('SELECT id,username,nickname,password_hash,created_at FROM users WHERE username=?').get(body.username);
  if (!row || !(await bcrypt.compare(body.password, row.password_hash))) throw new HttpError(401, 'INVALID_CREDENTIALS', '아이디 또는 비밀번호가 올바르지 않습니다.');
  return publicUser(row);
}

export function updateNickname(db, id, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badInput();
  const nickname = validateNickname(body.nickname);
  try {
    db.prepare('UPDATE users SET nickname=?,updated_at=? WHERE id=?').run(nickname, new Date().toISOString(), id);
  } catch (error) {
    if (isUniqueConstraint(error)) throw new HttpError(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
    throw error;
  }
  return publicUser(db.prepare('SELECT id,username,nickname,created_at FROM users WHERE id=?').get(id));
}

export async function changePassword(db, id, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.currentPassword !== 'string') throw badInput();
  validatePassword(body.currentPassword);
  const nextPassword = validatePassword(body.newPassword);
  const row = db.prepare('SELECT password_hash FROM users WHERE id=?').get(id);
  if (!row || !(await bcrypt.compare(body.currentPassword, row.password_hash))) throw new HttpError(401, 'INVALID_CREDENTIALS', '현재 비밀번호가 올바르지 않습니다.');
  const hash = await bcrypt.hash(nextPassword, 12);
  db.prepare('UPDATE users SET password_hash=?,updated_at=? WHERE id=?').run(hash, new Date().toISOString(), id);
}
