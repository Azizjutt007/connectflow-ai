import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { messagesApi } from '../../api/messages.api';
import { ChatMessage } from '../../types';

interface ChatState {
  activeConversationUserId: string | null;
  messagesByUser: Record<string, ChatMessage[]>;
  typingByUser: Record<string, boolean>;
  onlineUserIds: string[];
  loadingHistoryFor: string | null;
}

const initialState: ChatState = {
  activeConversationUserId: null,
  messagesByUser: {},
  typingByUser: {},
  onlineUserIds: [],
  loadingHistoryFor: null,
};

export const loadHistoryThunk = createAsyncThunk(
  'chat/loadHistory',
  async (otherUserId: string) => {
    const messages = await messagesApi.history(otherUserId);
    return { otherUserId, messages };
  }
);

function upsertMessage(list: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  // Reconcile an optimistic (clientTempId) entry with the server-confirmed
  // message, or append if this is genuinely new.
  const existingIndex = incoming.clientTempId
    ? list.findIndex((m) => m.clientTempId === incoming.clientTempId)
    : list.findIndex((m) => m.id === incoming.id);

  if (existingIndex !== -1) {
    const next = [...list];
    next[existingIndex] = incoming;
    return next;
  }
  return [...list, incoming];
}

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActiveConversation(state, action: PayloadAction<string | null>) {
      state.activeConversationUserId = action.payload;
    },
    addOptimisticMessage(state, action: PayloadAction<{ otherUserId: string; message: ChatMessage }>) {
      const { otherUserId, message } = action.payload;
      const list = state.messagesByUser[otherUserId] ?? [];
      state.messagesByUser[otherUserId] = [...list, message];
    },
    reconcileMessage(state, action: PayloadAction<{ otherUserId: string; message: ChatMessage }>) {
      const { otherUserId, message } = action.payload;
      const list = state.messagesByUser[otherUserId] ?? [];
      state.messagesByUser[otherUserId] = upsertMessage(list, message);
    },
    receiveMessage(state, action: PayloadAction<{ currentUserId: string; message: ChatMessage }>) {
      const { currentUserId, message } = action.payload;
      const otherUserId = message.senderId === currentUserId ? message.receiverId : message.senderId;
      const list = state.messagesByUser[otherUserId] ?? [];
      state.messagesByUser[otherUserId] = upsertMessage(list, message);
    },
    // messageIds alone are enough to locate the right conversation(s): we
    // don't need the caller to know which thread a message belongs to.
    markMessagesDelivered(state, action: PayloadAction<{ messageIds: string[] }>) {
      const idSet = new Set(action.payload.messageIds);
      for (const otherUserId of Object.keys(state.messagesByUser)) {
        state.messagesByUser[otherUserId] = state.messagesByUser[otherUserId].map((m) =>
          idSet.has(m.id) && m.status === 'SENT' ? { ...m, status: 'DELIVERED' } : m
        );
      }
    },
    markConversationSeen(state, action: PayloadAction<{ otherUserId: string }>) {
      const { otherUserId } = action.payload;
      const list = state.messagesByUser[otherUserId];
      if (!list) return;
      state.messagesByUser[otherUserId] = list.map((m) =>
        m.status !== 'SEEN' ? { ...m, status: 'SEEN' } : m
      );
    },
    messageEdited(state, action: PayloadAction<{ otherUserId: string; message: ChatMessage }>) {
      const { otherUserId, message } = action.payload;
      const list = state.messagesByUser[otherUserId];
      if (!list) return;
      state.messagesByUser[otherUserId] = list.map((m) => (m.id === message.id ? message : m));
    },
    messageDeleted(state, action: PayloadAction<{ messageId: string }>) {
      const { messageId } = action.payload;
      for (const otherUserId of Object.keys(state.messagesByUser)) {
        state.messagesByUser[otherUserId] = state.messagesByUser[otherUserId].filter((m) => m.id !== messageId);
      }
    },
    setTyping(state, action: PayloadAction<{ userId: string; isTyping: boolean }>) {
      state.typingByUser[action.payload.userId] = action.payload.isTyping;
    },
    setPresenceList(state, action: PayloadAction<string[]>) {
      state.onlineUserIds = action.payload;
    },
    setUserOnline(state, action: PayloadAction<string>) {
      if (!state.onlineUserIds.includes(action.payload)) {
        state.onlineUserIds.push(action.payload);
      }
    },
    setUserOffline(state, action: PayloadAction<string>) {
      state.onlineUserIds = state.onlineUserIds.filter((id) => id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadHistoryThunk.pending, (state, action) => {
        state.loadingHistoryFor = action.meta.arg;
      })
      .addCase(loadHistoryThunk.fulfilled, (state, action) => {
        state.messagesByUser[action.payload.otherUserId] = action.payload.messages;
        state.loadingHistoryFor = null;
      })
      .addCase(loadHistoryThunk.rejected, (state) => {
        state.loadingHistoryFor = null;
      });
  },
});

export const {
  setActiveConversation,
  addOptimisticMessage,
  reconcileMessage,
  receiveMessage,
  markMessagesDelivered,
  markConversationSeen,
  messageEdited,
  messageDeleted,
  setTyping,
  setPresenceList,
  setUserOnline,
  setUserOffline,
} = chatSlice.actions;
export default chatSlice.reducer;
