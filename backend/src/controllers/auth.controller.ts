import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { authService } from '../services/auth.service';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { prisma } from '../config/db';

const REFRESH_COOKIE_NAME = 'cf_refresh_token';

function refreshCookieOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/api/auth',
    maxAge: maxAgeMs,
  };
}

function sanitizeUser(user: { id: string; email: string; username: string; displayName: string; avatarUrl: string | null; isOnline: boolean }) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    isOnline: user.isOnline,
  };
}

export const authController = {
  register: asyncHandler(async (req: Request, res: Response) => {
    const { user, tokens } = await authService.register(req.body);

    res.cookie(
      REFRESH_COOKIE_NAME,
      tokens.refreshToken,
      refreshCookieOptions(tokens.refreshTokenExpiresAt.getTime() - Date.now())
    );

    res.status(201).json({
      user: sanitizeUser(user),
      accessToken: tokens.accessToken,
    });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const { email, password, rememberMe } = req.body;

    const { user, tokens } = await authService.login({
      email,
      password,
      rememberMe,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    res.cookie(
      REFRESH_COOKIE_NAME,
      tokens.refreshToken,
      refreshCookieOptions(tokens.refreshTokenExpiresAt.getTime() - Date.now())
    );

    res.status(200).json({
      user: sanitizeUser(user),
      accessToken: tokens.accessToken,
    });
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawToken) throw AppError.unauthorized('No refresh token provided');

    const { user, tokens } = await authService.refresh(
      rawToken,
      req.headers['user-agent'],
      req.ip
    );

    res.cookie(
      REFRESH_COOKIE_NAME,
      tokens.refreshToken,
      refreshCookieOptions(tokens.refreshTokenExpiresAt.getTime() - Date.now())
    );

    res.status(200).json({
      user: sanitizeUser(user),
      accessToken: tokens.accessToken,
    });
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

    if (rawToken) {
      await authService.logout(rawToken);
    }
    if (req.user) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { isOnline: false, lastSeenAt: new Date() },
      });
    }

    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    res.status(200).json({ message: 'Logged out successfully' });
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw AppError.unauthorized();
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) throw AppError.notFound('User not found');
    res.status(200).json({ user: sanitizeUser(user) });
  }),
};

export { REFRESH_COOKIE_NAME };
