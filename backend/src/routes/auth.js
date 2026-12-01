import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { authenticate, COOKIE_NAME, ISSUER, AUDIENCE } from '../middleware/authenticate.js';
import { register, login, publicUser, updateNickname, changePassword } from '../services/authService.js';

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);

export function createAuthRouter(db, { secret, expiresIn, maxAge, nodeEnv }) {
  const router = Router();
  const requireUser = authenticate(db, secret);
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: nodeEnv === 'production', path: '/', maxAge };
  const clearCookie = (res) => res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', secure: nodeEnv === 'production', path: '/' });
  const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ code: 'RATE_LIMITED', message: '잠시 후 다시 시도해 주세요.' }) });

  router.post('/register', authLimit, asyncRoute(async (req, res) => {
    const user = await register(db, req.body);
    res.status(201).json({ user });
  }));
  router.post('/login', authLimit, asyncRoute(async (req, res) => {
    const user = await login(db, req.body);
    const token = jwt.sign({}, secret, { algorithm: 'HS256', subject: String(user.id), issuer: ISSUER, audience: AUDIENCE, expiresIn });
    res.cookie(COOKIE_NAME, token, cookieOptions).json({ user });
  }));
  router.post('/logout', (_req, res) => { clearCookie(res); res.status(204).end(); });
  router.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));
  router.patch('/me', requireUser, (req, res, next) => {
    try { res.json({ user: updateNickname(db, req.user.id, req.body) }); } catch (error) { next(error); }
  });
  router.patch('/password', requireUser, authLimit, asyncRoute(async (req, res) => {
    await changePassword(db, req.user.id, req.body);
    clearCookie(res);
    res.status(204).end();
  }));
  return router;
}
