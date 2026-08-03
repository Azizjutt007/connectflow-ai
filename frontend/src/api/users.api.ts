import { api } from './client';
import { User } from '../types';

export const usersApi = {
  list: (q?: string) =>
    api.get<{ users: User[] }>('/api/users', { params: q ? { q } : undefined }).then((r) => r.data.users),

  getById: (id: string) => api.get<{ user: User }>(`/api/users/${id}`).then((r) => r.data.user),
};
