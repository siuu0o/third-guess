import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate } from '../middleware/authenticate.js';
import { startGame, retryGame, getGame, unlockClue, submitAnswer, getResult } from '../services/gameService.js';

const wrap = (handler) => (req, res, next) => { try { handler(req, res); } catch (error) { next(error); } };
const limit = (count) => rateLimit({ windowMs: 15 * 60 * 1000, limit: count, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ code: 'RATE_LIMITED', message: '잠시 후 다시 시도해 주세요.' }) });

export function createGamesRouter(db, secret) {
  const router = Router();
  router.use(authenticate(db, secret));
  const answerLimit = limit(30);
  const clueLimit = limit(120);
  router.post('/', wrap((req, res) => {
    const { created, game } = startGame(db, req.body?.storyId, req.user.id);
    res.status(created ? 201 : 200).json(game);
  }));
  router.get('/:id', wrap((req, res) => res.json(getGame(db, req.params.id, req.user.id))));
  router.put('/:id/clues/:clueId', clueLimit, wrap((req, res) => res.json(unlockClue(db, req.params.id, req.params.clueId, req.user.id))));
  router.post('/:id/answers', answerLimit, wrap((req, res) => res.json(submitAnswer(db, req.params.id, req.body, req.user.id))));
  router.get('/:id/result', wrap((req, res) => res.json(getResult(db, req.params.id, req.user.id))));
  router.post('/:id/retry', wrap((req, res) => {
    const { created, game } = retryGame(db, req.params.id, req.user.id);
    res.status(created ? 201 : 200).json(game);
  }));
  return router;
}
