import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../middleware/authenticate.js';
import { listStories, getStory } from '../services/storyService.js';
import { createCommunityStory, getCommunityStoryForEdit, updateCommunityStory, setCommunityStoryStatus, deleteCommunityStory } from '../services/communityStoryService.js';
import { setLike } from '../services/recordService.js';

const wrap = (handler) => (req, res, next) => { try { handler(req, res); } catch (error) { next(error); } };

export function createStoriesRouter(db, { secret }) {
  const router = Router();
  const required = authenticate(db, secret);
  router.post('/', required, wrap((req, res) => res.status(201).json(createCommunityStory(db, req.user.id, req.body))));
  router.get('/:id/edit', required, wrap((req, res) => res.json(getCommunityStoryForEdit(db, req.params.id, req.user.id))));
  router.put('/:id', required, wrap((req, res) => res.json(updateCommunityStory(db, req.params.id, req.user.id, req.body))));
  router.patch('/:id/status', required, wrap((req, res) => res.json(setCommunityStoryStatus(db, req.params.id, req.user.id, req.body))));
  router.delete('/:id', required, wrap((req, res) => { deleteCommunityStory(db, req.params.id, req.user.id); res.status(204).end(); }));
  router.put('/:id/like', required, wrap((req, res) => res.json(setLike(db, req.params.id, req.user.id, true))));
  router.delete('/:id/like', required, wrap((req, res) => res.json(setLike(db, req.params.id, req.user.id, false))));
  router.use(optionalAuthenticate(db, secret));
  router.get('/', (req, res, next) => {
    try { res.json(listStories(db, req.query, req.user?.id)); } catch (error) { next(error); }
  });
  router.get('/:id', (req, res, next) => {
    try { res.json(getStory(db, req.params.id, req.user?.id)); } catch (error) { next(error); }
  });
  return router;
}
