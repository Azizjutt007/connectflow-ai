import { useCallback, useRef } from 'react';
import { v4 as uuid } from 'uuid';
import { getSocket } from '../socket/socketManager';
import { SOCKET_EVENTS } from '../socket/socketEvents';
import { useAppDispatch, useAppSelector } from './redux';
import { addOptimisticMessage, reconcileMessage } from '../features/chat/chatSlice';
import { ChatMessage } from '../types';

interface SendAckResponse {
  ok: boolean;
  message?: ChatMessage;
  error?: string;
  clientTempId?: string;
}

export function useChatSocket() {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((s) => s.auth.user);
  const typingTimeoutRef = useRef<number | null>(null);

  const sendMessage = useCallback(
    (receiverId: string, content: string) => {
      const socket = getSocket();
      if (!socket || !currentUser || !content.trim()) return;

      const clientTempId = uuid();
      const optimisticMessage: ChatMessage = {
        id: clientTempId,
        clientTempId,
        content: content.trim(),
        senderId: currentUser.id,
        receiverId,
        status: 'SENT',
        editedAt: null,
        deletedAt: null,
        createdAt: new Date().toISOString(),
        conversationKey: [currentUser.id, receiverId].sort().join(':'),
        sender: {
          id: currentUser.id,
          username: currentUser.username,
          displayName: currentUser.displayName,
          avatarUrl: currentUser.avatarUrl,
        },
        pending: true,
      };

      dispatch(addOptimisticMessage({ otherUserId: receiverId, message: optimisticMessage }));

      socket.emit(
        SOCKET_EVENTS.MESSAGE_SEND,
        { receiverId, content: content.trim(), clientTempId },
        (res: SendAckResponse) => {
          if (res.ok && res.message) {
            dispatch(reconcileMessage({ otherUserId: receiverId, message: { ...res.message, clientTempId } }));
          }
          // On failure we deliberately leave the optimistic bubble in place
          // with pending:true rather than silently dropping it — the sender
          // should be able to see + retry a failed send, not lose it.
        }
      );
    },
    [currentUser, dispatch]
  );

  const startTyping = useCallback((receiverId: string) => {
    getSocket()?.emit(SOCKET_EVENTS.TYPING_START, { receiverId });
  }, []);

  const stopTyping = useCallback((receiverId: string) => {
    getSocket()?.emit(SOCKET_EVENTS.TYPING_STOP, { receiverId });
  }, []);

  // Debounced typing signal: call on every keystroke, it handles start/stop.
  const notifyTyping = useCallback(
    (receiverId: string) => {
      startTyping(receiverId);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => stopTyping(receiverId), 1500);
    },
    [startTyping, stopTyping]
  );

  const markSeen = useCallback((otherUserId: string) => {
    getSocket()?.emit(SOCKET_EVENTS.MESSAGE_SEEN, { otherUserId });
  }, []);

  const editMessage = useCallback((messageId: string, content: string) => {
    getSocket()?.emit(SOCKET_EVENTS.MESSAGE_EDIT, { messageId, content });
  }, []);

  const deleteMessage = useCallback((messageId: string) => {
    getSocket()?.emit(SOCKET_EVENTS.MESSAGE_DELETE, { messageId });
  }, []);

  return { sendMessage, notifyTyping, markSeen, editMessage, deleteMessage };
}
