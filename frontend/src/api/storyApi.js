import { apiRequest } from './client.js';

export const storyApi = {
  list: (params, signal) => apiRequest(`/stories?${params.toString()}`, { signal }),
  detail: (id, signal) => apiRequest(`/stories/${id}`, { signal }),
  mine: (signal) => apiRequest('/users/me/stories', { signal }),
  edit: (id, signal) => apiRequest(`/stories/${id}/edit`, { signal }),
  create: (body) => apiRequest('/stories', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/stories/${id}`, { method: 'PUT', body }),
  status: (id, status) => apiRequest(`/stories/${id}/status`, { method: 'PATCH', body: { status } }),
  remove: (id) => apiRequest(`/stories/${id}`, { method: 'DELETE' }),
  like: (id) => apiRequest(`/stories/${id}/like`, { method: 'PUT' }),
  unlike: (id) => apiRequest(`/stories/${id}/like`, { method: 'DELETE' }),
};
