import { apiRequest } from './client.js';

export const gameApi = {
  start: (storyId) => apiRequest('/games', { method: 'POST', body: { storyId } }),
  get: (id, signal) => apiRequest(`/games/${id}`, { signal }),
  unlock: (id, clueId) => apiRequest(`/games/${id}/clues/${clueId}`, { method: 'PUT' }),
  answer: (id, choiceId, requestId) => apiRequest(`/games/${id}/answers`, { method: 'POST', body: { choiceId, requestId } }),
  result: (id, signal) => apiRequest(`/games/${id}/result`, { signal }),
  retry: (id) => apiRequest(`/games/${id}/retry`, { method: 'POST' }),
};
