import { Server } from 'socket.io';
import { z } from 'zod';
import { AuthenticatedSocket } from './socketAuth.middleware';
import { presenceTracker } from './presenceTracker';
import { messageService } from '../services/message.service';
import { prisma } from '../config/db';
import { logger } from '../config/logger';

// Socket event name constants keep client/server in sync and typo-proof.
export const SOCKET_EVENTS = {
  MESSAGE_SEND: 'message:send',
  MESSAGE_NEW: 'message:new',
  MESSAGE_SENT_ACK: 'message:sent_ack',
  MESSAGE_DELIVERED: 'message:delivered',
  MESSAGE_SEEN: 'message:seen',
  MESSAGE_EDIT: 'message:edit',
  MESSAGE_EDITED: 'message:edited',
  MESSAGE_DELETE: 'message:delete',
  MESSAGE_DELETED: 'message:deleted',
  TYPING_START: 'typing:start',
  TYPING_STOP: 'typing:stop',
  PRESENCE_ONLINE: 'presence:online',
  PRESENCE_OFFLINE: 'presence:offline',
  PRESENCE_LIST: 'presence:list',
  ERROR: 'socket:error',
} as const;

const sendMessageSchema = z.object({
  receiverId: z.string().uuid(),
  content: z.string().trim().min(1).max(4000),
  clientTempId: z.string().optional(), // lets the client reconcile its optimistic message
});

const editMessageSchema = z.object({
  messageId: z.string().uuid(),
  content: z.string().trim().min(1).max(4000),
});

const deleteMessageSchema = z.object({
  messageId: z.string().uuid(),
});

const receiverOnlySchema = z.object({
  receiverId: z.string().uuid(),
});

// Personal room name every user joins on connect, so we can address a user
// by id without tracking raw socket ids anywhere outside presenceTracker.
function userRoom(userId: string): string {
  return `user:${userId}`;
}

export function registerChatSocket(io: Server): void {
  io.on('connection', (socket) => {
    const authedSocket = socket as AuthenticatedSocket;
    const { id: userId } = authedSocket.user;

    socket.join(userRoom(userId));

    const { isFirstConnection } = presenceTracker.addConnection(userId, socket.id);

    if (isFirstConnection) {
      prisma.user
        .update({ where: { id: userId }, data: { isOnline: true } })
        .catch((err: unknown) => logger.error('Failed to set user online', err));
      socket.broadcast.emit(SOCKET_EVENTS.PRESENCE_ONLINE, { userId });
    }

    // Let the newly connected client know who's currently online.
    socket.emit(SOCKET_EVENTS.PRESENCE_LIST, { userIds: presenceTracker.onlineUserIds() });

    socket.on(SOCKET_EVENTS.MESSAGE_SEND, async (payload, ack?: (res: unknown) => void) => {
      try {
        const { receiverId, content, clientTempId } = sendMessageSchema.parse(payload);

        const message = await messageService.send(userId, receiverId, content);

        // Deliver to receiver's room (all their tabs/devices).
        io.to(userRoom(receiverId)).emit(SOCKET_EVENTS.MESSAGE_NEW, { message });

        // If the receiver is online right now, mark delivered immediately
        // and let the sender know.
        if (presenceTracker.isOnline(receiverId)) {
          await messageService.markDelivered(receiverId, [message.id]);
          io.to(userRoom(userId)).emit(SOCKET_EVENTS.MESSAGE_DELIVERED, {
            messageIds: [message.id],
          });
        }

        ack?.({ ok: true, message, clientTempId });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
        ack?.({ ok: false, error: errorMessage, clientTempId: (payload as { clientTempId?: string })?.clientTempId });
        socket.emit(SOCKET_EVENTS.ERROR, { context: SOCKET_EVENTS.MESSAGE_SEND, message: errorMessage });
      }
    });

    socket.on(SOCKET_EVENTS.MESSAGE_EDIT, async (payload, ack?: (res: unknown) => void) => {
      try {
        const { messageId, content } = editMessageSchema.parse(payload);
        const message = await messageService.editMessage(userId, messageId, content);
        io.to(userRoom(message.senderId)).to(userRoom(message.receiverId)).emit(SOCKET_EVENTS.MESSAGE_EDITED, { message });
        ack?.({ ok: true });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to edit message';
        ack?.({ ok: false, error: errorMessage });
      }
    });

    socket.on(SOCKET_EVENTS.MESSAGE_DELETE, async (payload, ack?: (res: unknown) => void) => {
      try {
        const { messageId } = deleteMessageSchema.parse(payload);
        const message = await messageService.deleteMessage(userId, messageId);
        io.to(userRoom(message.senderId)).to(userRoom(message.receiverId)).emit(SOCKET_EVENTS.MESSAGE_DELETED, {
          messageId: message.id,
        });
        ack?.({ ok: true });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to delete message';
        ack?.({ ok: false, error: errorMessage });
      }
    });

    socket.on(SOCKET_EVENTS.MESSAGE_SEEN, async (payload) => {
      try {
        const { receiverId: otherUserId } = receiverOnlySchema.parse({ receiverId: payload?.otherUserId });
        await messageService.markSeen(userId, otherUserId);
        io.to(userRoom(otherUserId)).emit(SOCKET_EVENTS.MESSAGE_SEEN, { seenBy: userId });
      } catch (err) {
        logger.error('message:seen handling failed', err);
      }
    });

    socket.on(SOCKET_EVENTS.TYPING_START, (payload) => {
      const parsed = receiverOnlySchema.safeParse(payload);
      if (!parsed.success) return;
      io.to(userRoom(parsed.data.receiverId)).emit(SOCKET_EVENTS.TYPING_START, { userId });
    });

    socket.on(SOCKET_EVENTS.TYPING_STOP, (payload) => {
      const parsed = receiverOnlySchema.safeParse(payload);
      if (!parsed.success) return;
      io.to(userRoom(parsed.data.receiverId)).emit(SOCKET_EVENTS.TYPING_STOP, { userId });
    });

    socket.on('disconnect', () => {
      const { isLastConnection } = presenceTracker.removeConnection(userId, socket.id);
      if (isLastConnection) {
        prisma.user
          .update({ where: { id: userId }, data: { isOnline: false, lastSeenAt: new Date() } })
          .catch((err: unknown) => logger.error('Failed to set user offline', err));
        socket.broadcast.emit(SOCKET_EVENTS.PRESENCE_OFFLINE, { userId, lastSeenAt: new Date().toISOString() });
      }
    });
  });
}

// Scaling note: to run more than one Node process/instance behind a load
// balancer, swap the default in-memory adapter for @socket.io/redis-adapter
// and move PresenceTracker's state into Redis (e.g. a set per user of
// connected socket ids, keyed the same way). The event contracts above
// don't change — only where connection state lives.
