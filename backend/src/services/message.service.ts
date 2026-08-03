import { prisma } from '../config/db';
import { AppError } from '../utils/AppError';

// Deterministic key so a 1-to-1 thread can be queried in a single indexed
// lookup regardless of who is "sender" vs "receiver" in a given row.
export function conversationKeyFor(userIdA: string, userIdB: string): string {
  return [userIdA, userIdB].sort().join(':');
}

export const messageService = {
  async send(senderId: string, receiverId: string, content: string) {
    if (senderId === receiverId) {
      throw AppError.badRequest('Cannot send a message to yourself');
    }
    const receiver = await prisma.user.findUnique({ where: { id: receiverId } });
    if (!receiver) throw AppError.notFound('Recipient not found');

    const message = await prisma.message.create({
      data: {
        senderId,
        receiverId,
        content,
        conversationKey: conversationKeyFor(senderId, receiverId),
      },
      include: {
        sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      },
    });

    return message;
  },

  async getConversation(userId: string, otherUserId: string, cursor?: string, take = 30) {
    const key = conversationKeyFor(userId, otherUserId);

    const messages = await prisma.message.findMany({
      where: { conversationKey: key, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      include: {
        sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
      },
    });

    // Return oldest-first for natural rendering in the chat window.
    return messages.reverse();
  },

  async markDelivered(receiverId: string, messageIds: string[]) {
    if (messageIds.length === 0) return;
    await prisma.message.updateMany({
      where: { id: { in: messageIds }, receiverId, status: 'SENT' },
      data: { status: 'DELIVERED' },
    });
  },

  async markSeen(receiverId: string, otherUserId: string) {
    const key = conversationKeyFor(receiverId, otherUserId);
    await prisma.message.updateMany({
      where: {
        conversationKey: key,
        receiverId,
        status: { in: ['SENT', 'DELIVERED'] },
      },
      data: { status: 'SEEN' },
    });
  },

  async editMessage(userId: string, messageId: string, content: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw AppError.notFound('Message not found');
    if (message.senderId !== userId) throw AppError.forbidden('You can only edit your own messages');
    if (message.deletedAt) throw AppError.badRequest('Cannot edit a deleted message');

    return prisma.message.update({
      where: { id: messageId },
      data: { content, editedAt: new Date() },
    });
  },

  async deleteMessage(userId: string, messageId: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw AppError.notFound('Message not found');
    if (message.senderId !== userId) throw AppError.forbidden('You can only delete your own messages');

    return prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
    });
  },
};
