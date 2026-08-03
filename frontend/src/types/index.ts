export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isOnline: boolean;
  lastSeenAt?: string;
}

export type MessageStatus = 'SENT' | 'DELIVERED' | 'SEEN';

export interface ChatMessage {
  id: string;
  content: string;
  senderId: string;
  receiverId: string;
  status: MessageStatus;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  conversationKey: string;
  sender: Pick<User, 'id' | 'username' | 'displayName' | 'avatarUrl'>;
  // Present only on optimistic (not-yet-acked) messages rendered client-side.
  clientTempId?: string;
  pending?: boolean;
}
