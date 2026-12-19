import jwt from 'jsonwebtoken';
import { HttpError } from '../utils/httpError.js';

export const COOKIE_NAME = 'third_guess_token';
export const ISSUER = 'the-third-guess';
export const AUDIENCE = 'the-third-guess-web';

export function authenticate(db, secret) {
  const findUser = db.prepare('SELECT id, username, nickname, created_at FROM users WHERE id = ?');
  return (req, _res, next) => {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return next(new HttpError(401, 'TOKEN_REQUIRED', '로그인이 필요합니다.'));
    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE });
      const id = Number(payload.sub);
      if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Invalid subject');
      const user = findUser.get(id);
      if (!user) throw new Error('Unknown user');
      req.user = user;
      next();
    } catch (error) {
      const expired = error instanceof jwt.TokenExpiredError;
      next(new HttpError(401, expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN', expired ? '로그인 시간이 만료되었습니다.' : '유효하지 않은 로그인 정보입니다.'));
    }
  };
}

export function optionalAuthenticate(db, secret) {
  const required = authenticate(db, secret);
  return (req, res, next) => req.cookies?.[COOKIE_NAME] ? required(req, res, next) : next();
}
