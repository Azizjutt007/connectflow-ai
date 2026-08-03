import { api } from './client';
import { ChatMessage } from '../types';

export const messagesApi = {
  history: (otherUserId: string, cursor?: string) =>
    api
      .get<{ messages: ChatMessage[] }>(`/api/messages/${otherUserId}`, {
        params: cursor ? { cursor } : undefined,
      })
      .then((r) => r.data.messages),

  markSeen: (otherUserId: string) => api.post(`/api/messages/${otherUserId}/seen`).then((r) => r.data),
};
