import { createContext, useContext, useEffect, ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { bootstrapSessionThunk } from './authSlice';
import {
  receiveMessage,
  markMessagesDelivered,
  markConversationSeen,
  messageEdited,
  messageDeleted,
  setTyping,
  setPresenceList,
  setUserOnline,
  setUserOffline,
} from '../chat/chatSlice';
import { connectSocket, disconnectSocket } from '../../socket/socketManager';
import { SOCKET_EVENTS } from '../../socket/socketEvents';
import { tokenStore } from '../../api/tokenStore';
import { ChatMessage } from '../../types';

interface AuthContextValue {
  isBootstrapping: boolean;
}

const AuthContext = createContext<AuthContextValue>({ isBootstrapping: true });

export function useAuthContext(): AuthContextValue {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { user, status } = useAppSelector((s) => s.auth);

  // Attempt to silently restore the session via the httpOnly refresh cookie
  // once, on first mount.
  useEffect(() => {
    dispatch(bootstrapSessionThunk());
  }, [dispatch]);

  // Once authenticated, open the single app-wide socket connection and wire
  // its events into Redux. Torn down on logout / user change.
  useEffect(() => {
    if (!user) return;
    const token = tokenStore.get();
    if (!token) return;

    const socket = connectSocket(token);

    const onNewMessage = (payload: { message: ChatMessage }) => {
      dispatch(receiveMessage({ currentUserId: user.id, message: payload.message }));
    };
    const onDelivered = (payload: { messageIds: string[] }) => {
      dispatch(markMessagesDelivered({ messageIds: payload.messageIds }));
    };
    const onSeen = (payload: { seenBy: string }) => {
      dispatch(markConversationSeen({ otherUserId: payload.seenBy }));
    };
    const onEdited = (payload: { message: ChatMessage }) => {
      const otherUserId = payload.message.senderId === user.id ? payload.message.receiverId : payload.message.senderId;
      dispatch(messageEdited({ otherUserId, message: payload.message }));
    };
    const onDeleted = (payload: { messageId: string }) => {
      dispatch(messageDeleted({ messageId: payload.messageId }));
    };
    const onTypingStart = (payload: { userId: string }) => dispatch(setTyping({ userId: payload.userId, isTyping: true }));
    const onTypingStop = (payload: { userId: string }) => dispatch(setTyping({ userId: payload.userId, isTyping: false }));
    const onPresenceList = (payload: { userIds: string[] }) => dispatch(setPresenceList(payload.userIds));
    const onPresenceOnline = (payload: { userId: string }) => dispatch(setUserOnline(payload.userId));
    const onPresenceOffline = (payload: { userId: string }) => dispatch(setUserOffline(payload.userId));

    socket.on(SOCKET_EVENTS.MESSAGE_NEW, onNewMessage);
    socket.on(SOCKET_EVENTS.MESSAGE_DELIVERED, onDelivered);
    socket.on(SOCKET_EVENTS.MESSAGE_SEEN, onSeen);
    socket.on(SOCKET_EVENTS.MESSAGE_EDITED, onEdited);
    socket.on(SOCKET_EVENTS.MESSAGE_DELETED, onDeleted);
    socket.on(SOCKET_EVENTS.TYPING_START, onTypingStart);
    socket.on(SOCKET_EVENTS.TYPING_STOP, onTypingStop);
    socket.on(SOCKET_EVENTS.PRESENCE_LIST, onPresenceList);
    socket.on(SOCKET_EVENTS.PRESENCE_ONLINE, onPresenceOnline);
    socket.on(SOCKET_EVENTS.PRESENCE_OFFLINE, onPresenceOffline);

    return () => {
      socket.off(SOCKET_EVENTS.MESSAGE_NEW, onNewMessage);
      socket.off(SOCKET_EVENTS.MESSAGE_DELIVERED, onDelivered);
      socket.off(SOCKET_EVENTS.MESSAGE_SEEN, onSeen);
      socket.off(SOCKET_EVENTS.MESSAGE_EDITED, onEdited);
      socket.off(SOCKET_EVENTS.MESSAGE_DELETED, onDeleted);
      socket.off(SOCKET_EVENTS.TYPING_START, onTypingStart);
      socket.off(SOCKET_EVENTS.TYPING_STOP, onTypingStop);
      socket.off(SOCKET_EVENTS.PRESENCE_LIST, onPresenceList);
      socket.off(SOCKET_EVENTS.PRESENCE_ONLINE, onPresenceOnline);
      socket.off(SOCKET_EVENTS.PRESENCE_OFFLINE, onPresenceOffline);
    };
  }, [user, dispatch]);

  useEffect(() => {
    if (status === 'unauthenticated') {
      disconnectSocket();
    }
  }, [status]);

  return <AuthContext.Provider value={{ isBootstrapping: status === 'idle' || status === 'loading' }}>{children}</AuthContext.Provider>;
}
