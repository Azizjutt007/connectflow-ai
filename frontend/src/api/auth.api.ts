import { api } from './client';
import { User } from '../types';

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export const authApi = {
  register: (input: { email: string; username: string; password: string; displayName: string }) =>
    api.post<AuthResponse>('/api/auth/register', input).then((r) => r.data),

  login: (input: { email: string; password: string; rememberMe?: boolean }) =>
    api.post<AuthResponse>('/api/auth/login', input).then((r) => r.data),

  refresh: () => api.post<AuthResponse>('/api/auth/refresh').then((r) => r.data),

  logout: () => api.post<{ message: string }>('/api/auth/logout').then((r) => r.data),

  me: () => api.get<{ user: User }>('/api/auth/me').then((r) => r.data),
};
