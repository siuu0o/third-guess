import { apiRequest } from './client.js';

export const authApi = {
  register: (values) => apiRequest('/auth/register', { method: 'POST', body: values }),
  login: (values) => apiRequest('/auth/login', { method: 'POST', body: values }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  me: (signal) => apiRequest('/auth/me', { signal }),
  updateProfile: (values) => apiRequest('/auth/me', { method: 'PATCH', body: values }),
  changePassword: (values) => apiRequest('/auth/password', { method: 'PATCH', body: values }),
};
