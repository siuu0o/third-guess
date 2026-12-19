import { apiRequest } from './client.js';

export const recordApi = {
  rankings: (params, signal) => apiRequest(`/rankings?${params.toString()}`, { signal }),
  history: (params, signal) => apiRequest(`/users/me/history?${params.toString()}`, { signal }),
  stats: (signal) => apiRequest('/users/me/stats', { signal }),
};
