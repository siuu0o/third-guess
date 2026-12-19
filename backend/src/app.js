import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuthRouter } from './routes/auth.js';
import { createStoriesRouter } from './routes/stories.js';
import { createGamesRouter } from './routes/games.js';
import { authenticate, optionalAuthenticate } from './middleware/authenticate.js';
import { listMyStories } from './services/communityStoryService.js';
import { getRankings, getStats, listHistory } from './services/recordService.js';
import { requireOrigin } from './middleware/origin.js';
import { HttpError } from './utils/httpError.js';

const frontendDist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));

export function createApp(db, options = {}) {
  const nodeEnv = options.nodeEnv || process.env.NODE_ENV || 'development';
  const secret = options.jwtSecret || process.env.JWT_SECRET || 'development-only-replace-before-deployment';
  const appOrigin = options.appOrigin || process.env.APP_ORIGIN || 'http://localhost:5173';
  const expiresIn = options.jwtExpiresIn || process.env.JWT_EXPIRES_IN || '1h';
  const match = /^(\d+)([smhd])$/.exec(expiresIn);
  if (!match || Number(match[1]) < 1) throw new Error('JWT_EXPIRES_IN must use s, m, h, or d');
  const maxAge = Number(match[1]) * { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]];
  if (!Number.isSafeInteger(maxAge)) throw new Error('Invalid JWT expiry');
  if (nodeEnv === 'production' && (secret.length < 32 || secret === 'replace-with-random-secret' || secret === 'development-only-replace-before-deployment')) {
    throw new Error('A strong JWT_SECRET is required in production');
  }
  // USE_HTTPS=0 lets an HTTP-only deployment (e.g. http://<ip>:<port>) keep login cookies and load its assets.
  const envHttps = process.env.USE_HTTPS;
  if (envHttps !== undefined && envHttps !== '' && envHttps !== '0' && envHttps !== '1') throw new Error('USE_HTTPS must be 0 or 1');
  const useHttps = options.useHttps ?? (envHttps === '1' || envHttps === '0' ? envHttps === '1' : nodeEnv === 'production');
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(helmet(useHttps ? {} : {
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    strictTransportSecurity: false,
  }));
  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());
  app.use('/api', requireOrigin(appOrigin));

  app.get('/api/health', (_req, res, next) => {
    try {
      db.prepare('SELECT 1 AS ready').get();
      res.json({ status: 'ok', database: 'ok' });
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/auth', createAuthRouter(db, { secret, expiresIn, maxAge, useHttps }));
  app.use('/api/stories', createStoriesRouter(db, { secret }));
  const requireUser = authenticate(db, secret);
  const handle = (handler) => (req, res, next) => { try { res.json(handler(req)); } catch (error) { next(error); } };
  app.get('/api/users/me/stories', requireUser, handle((req) => ({ items: listMyStories(db, req.user.id) })));
  app.get('/api/users/me/history', requireUser, handle((req) => listHistory(db, req.user.id, req.query)));
  app.get('/api/users/me/stats', requireUser, handle((req) => getStats(db, req.user.id)));
  app.get('/api/rankings', optionalAuthenticate(db, secret), handle((req) => getRankings(db, req.query, req.user?.id)));
  app.use('/api/games', createGamesRouter(db, secret));

  app.use('/api', (_req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'API 경로를 찾을 수 없습니다.' }));

  if (existsSync(resolve(frontendDist, 'index.html'))) {
    app.use(express.static(frontendDist));
    app.get('*', (_req, res) => res.sendFile(resolve(frontendDist, 'index.html')));
  }

  app.use((error, _req, res, _next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ code: error.code, message: error.message });
    if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ code: 'BAD_INPUT', message: '입력값을 확인해 주세요.' });
    if (error.status === 413) return res.status(413).json({ code: 'BAD_INPUT', message: '요청 본문이 너무 큽니다.' });
    console.error(error);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: '서버 오류가 발생했습니다.' });
  });
  return app;
}
