import { apiRequest } from './client';

export const login = (email, password) =>
  apiRequest('/auth/login', { method: 'POST', body: { email, password } }).then((r) => r.data);

export const register = (name, email, password) =>
  apiRequest('/auth/register', { method: 'POST', body: { name, email, password } }).then((r) => r.data);

export const fetchMe = () => apiRequest('/auth/me').then((r) => r.data.user);
