import { apiRequest } from './client.js';

export const storyApi = {
  list: (params, signal) => apiRequest(`/stories?${params.toString()}`, { signal }),
  detail: (id, signal) => apiRequest(`/stories/${id}`, { signal }),
};
