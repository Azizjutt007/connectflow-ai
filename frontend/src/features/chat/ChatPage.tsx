import { Sidebar } from './Sidebar';
import { ChatWindow } from './ChatWindow';

export function ChatPage() {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      <Sidebar />
      <ChatWindow />
    </div>
  );
}
