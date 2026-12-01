import { Router } from 'express';
import { optionalAuthenticate } from '../middleware/authenticate.js';
import { listStories, getStory } from '../services/storyService.js';

export function createStoriesRouter(db, { secret }) {
  const router = Router();
  router.use(optionalAuthenticate(db, secret));
  router.get('/', (req, res, next) => {
    try { res.json(listStories(db, req.query, req.user?.id)); } catch (error) { next(error); }
  });
  router.get('/:id', (req, res, next) => {
    try { res.json(getStory(db, req.params.id, req.user?.id)); } catch (error) { next(error); }
  });
  return router;
}
