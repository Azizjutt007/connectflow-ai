import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usersApi } from '../../api/users.api';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { logoutThunk } from '../auth/authSlice';
import { setActiveConversation } from './chatSlice';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import clsx from 'clsx';

export function Sidebar() {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((s) => s.auth.user);
  const activeConversationUserId = useAppSelector((s) => s.chat.activeConversationUserId);
  const onlineUserIds = useAppSelector((s) => s.chat.onlineUserIds);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data: users, isLoading } = useQuery({
    queryKey: ['users', debouncedSearch],
    queryFn: () => usersApi.list(debouncedSearch || undefined),
  });

  return (
    <aside className="flex h-full w-80 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <Avatar name={currentUser?.displayName ?? '?'} src={currentUser?.avatarUrl} isOnline size="sm" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">{currentUser?.displayName}</p>
            <p className="text-xs text-slate-400">@{currentUser?.username}</p>
          </div>
        </div>
        <Button variant="ghost" onClick={() => dispatch(logoutThunk())} className="!px-2 !py-1.5 text-xs">
          Logout
        </Button>
      </div>

      <div className="p-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search people..."
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {isLoading && <p className="px-2 text-sm text-slate-400">Loading people...</p>}
        {!isLoading && users?.length === 0 && <p className="px-2 text-sm text-slate-400">No one found.</p>}

        {users?.map((u) => {
          const isOnline = onlineUserIds.includes(u.id);
          const isActive = activeConversationUserId === u.id;
          return (
            <button
              key={u.id}
              onClick={() => dispatch(setActiveConversation(u.id))}
              className={clsx(
                'flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors',
                isActive ? 'bg-brand-500/10' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              <Avatar name={u.displayName} src={u.avatarUrl} isOnline={isOnline} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{u.displayName}</p>
                <p className="truncate text-xs text-slate-400">{isOnline ? 'Online' : '@' + u.username}</p>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
