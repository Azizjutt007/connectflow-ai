import { useState } from 'react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { Check, CheckCheck, Clock, Pencil, Trash2 } from 'lucide-react';
import { ChatMessage } from '../../types';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  onEdit: (messageId: string, newContent: string) => void;
  onDelete: (messageId: string) => void;
}

function StatusIcon({ status, pending }: { status: ChatMessage['status']; pending?: boolean }) {
  if (pending) return <Clock className="h-3.5 w-3.5 text-white/60" />;
  if (status === 'SEEN') return <CheckCheck className="h-3.5 w-3.5 text-sky-300" />;
  if (status === 'DELIVERED') return <CheckCheck className="h-3.5 w-3.5 text-white/70" />;
  return <Check className="h-3.5 w-3.5 text-white/70" />;
}

export function MessageBubble({ message, isOwn, onEdit, onDelete }: MessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const submitEdit = () => {
    if (draft.trim() && draft.trim() !== message.content) {
      onEdit(message.id, draft.trim());
    }
    setIsEditing(false);
  };

  return (
    <div className={clsx('group flex', isOwn ? 'justify-end' : 'justify-start')}>
      <div className={clsx('flex max-w-[70%] flex-col', isOwn ? 'items-end' : 'items-start')}>
        <div
          className={clsx(
            'relative rounded-2xl px-4 py-2.5 text-sm shadow-sm',
            isOwn
              ? 'rounded-br-sm bg-brand-500 text-white'
              : 'rounded-bl-sm bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100',
            message.pending && 'opacity-70'
          )}
        >
          {isEditing ? (
            <div className="flex flex-col gap-2">
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitEdit();
                  if (e.key === 'Escape') setIsEditing(false);
                }}
                className="rounded-md bg-white/20 px-2 py-1 text-sm text-white outline-none placeholder:text-white/60"
              />
              <div className="flex gap-2 text-xs">
                <button onClick={submitEdit} className="underline">
                  Save
                </button>
                <button onClick={() => setIsEditing(false)} className="underline">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          )}

          {!isEditing && (
            <div className={clsx('mt-1 flex items-center gap-1 text-[11px]', isOwn ? 'text-white/70' : 'text-slate-400')}>
              <span>{format(new Date(message.createdAt), 'HH:mm')}</span>
              {message.editedAt && <span>(edited)</span>}
              {isOwn && <StatusIcon status={message.status} pending={message.pending} />}
            </div>
          )}
        </div>

        {isOwn && !isEditing && !message.pending && (
          <div className="mt-1 hidden gap-2 group-hover:flex">
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-600"
            >
              <Pencil className="h-3 w-3" /> Edit
            </button>
            <button
              onClick={() => onDelete(message.id)}
              className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-500"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
