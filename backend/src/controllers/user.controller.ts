import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { prisma } from '../config/db';
import { AppError } from '../utils/AppError';

export const userController = {
  // Directory of other users to start 1-to-1 chats with. Excludes the
  // requester, supports a simple `?q=` search over username/displayName.
  list: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw AppError.unauthorized();
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const users = await prisma.user.findMany({
      where: {
        id: { not: req.user.id },
        ...(q
          ? {
              OR: [
                { username: { contains: q } },
                { displayName: { contains: q } },
                { email: { contains: q } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        isOnline: true,
        lastSeenAt: true,
      },
      orderBy: { displayName: 'asc' },
      take: 50,
    });

    res.status(200).json({ users });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        isOnline: true,
        lastSeenAt: true,
      },
    });
    if (!user) throw AppError.notFound('User not found');
    res.status(200).json({ user });
  }),
};
