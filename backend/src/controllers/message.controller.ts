import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { messageService } from '../services/message.service';
import { AppError } from '../utils/AppError';

export const messageController = {
  // GET /api/messages/:otherUserId?cursor=<messageId>
  history: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw AppError.unauthorized();
    const { otherUserId } = req.params;
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;

    const messages = await messageService.getConversation(req.user.id, otherUserId, cursor);
    res.status(200).json({ messages });
  }),

  markSeen: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw AppError.unauthorized();
    const { otherUserId } = req.params;
    await messageService.markSeen(req.user.id, otherUserId);
    res.status(200).json({ message: 'Marked as seen' });
  }),
};
