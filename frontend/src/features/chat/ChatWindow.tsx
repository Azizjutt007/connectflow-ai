import { useEffect, useMemo, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { loadHistoryThunk } from './chatSlice';
import { usersApi } from '../../api/users.api';
import { useChatSocket } from '../../hooks/useChatSocket';
import { Avatar } from '../../components/ui/Avatar';
import { MessageBubble } from './MessageBubble';

export function ChatWindow() {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((s) => s.auth.user);
  const activeConversationUserId = useAppSelector((s) => s.chat.activeConversationUserId);
  const messagesByUser = useAppSelector((s) => s.chat.messagesByUser);
  const typingByUser = useAppSelector((s) => s.chat.typingByUser);
  const onlineUserIds = useAppSelector((s) => s.chat.onlineUserIds);
  const { sendMessage, notifyTyping, markSeen, editMessage, deleteMessage } = useChatSocket();

  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: peer } = useQuery({
    queryKey: ['user', activeConversationUserId],
    queryFn: () => usersApi.getById(activeConversationUserId as string),
    enabled: !!activeConversationUserId,
  });

  useEffect(() => {
    if (activeConversationUserId) {
      dispatch(loadHistoryThunk(activeConversationUserId));
    }
  }, [activeConversationUserId, dispatch]);

  const messages = useMemo(
    () => (activeConversationUserId ? messagesByUser[activeConversationUserId] ?? [] : []),
    [activeConversationUserId, messagesByUser]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Mark the conversation as seen whenever we're looking at it and new
  // messages arrive (simple heuristic — good enough without an
  // IntersectionObserver-based "read when visible" system).
  useEffect(() => {
    if (activeConversationUserId && messages.some((m) => m.receiverId === currentUser?.id && m.status !== 'SEEN')) {
      markSeen(activeConversationUserId);
    }
  }, [activeConversationUserId, messages, currentUser?.id, markSeen]);

  if (!activeConversationUserId) {
    return (
      <div className="flex flex-1 items-center justify-center text-slate-400">
        <p>Select someone from the list to start chatting.</p>
      </div>
    );
  }

  const isPeerTyping = typingByUser[activeConversationUserId];
  const isPeerOnline = onlineUserIds.includes(activeConversationUserId);

  const handleSend = () => {
    if (!draft.trim()) return;
    sendMessage(activeConversationUserId, draft);
    setDraft('');
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
        <Avatar name={peer?.displayName ?? '...'} src={peer?.avatarUrl} isOnline={isPeerOnline} size="sm" />
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{peer?.displayName ?? 'Loading...'}</p>
          <p className="text-xs text-slate-400">{isPeerTyping ? 'typing...' : isPeerOnline ? 'Online' : 'Offline'}</p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {messages.map((m) => (
          <MessageBubble
            key={m.clientTempId ?? m.id}
            message={m}
            isOwn={m.senderId === currentUser?.id}
            onEdit={editMessage}
            onDelete={deleteMessage}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              notifyTyping(activeConversationUserId);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={1}
            placeholder="Type a message..."
            className="max-h-32 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            onClick={handleSend}
            disabled={!draft.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white transition-colors hover:bg-brand-600 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
