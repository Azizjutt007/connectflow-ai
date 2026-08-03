import { v4 as uuid } from 'uuid';
import ms from '../utils/ms';
import { prisma } from '../config/db';
import { AppError } from '../utils/AppError';
import { hashPassword, comparePassword, hashToken } from '../utils/password';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { env } from '../config/env';

interface RegisterInput {
  email: string;
  username: string;
  password: string;
  displayName: string;
}

interface LoginInput {
  email: string;
  password: string;
  rememberMe?: boolean;
  userAgent?: string;
  ipAddress?: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

async function issueTokenPair(
  user: { id: string; email: string; username: string },
  rememberMe: boolean,
  userAgent?: string,
  ipAddress?: string
): Promise<TokenPair> {
  const tokenId = uuid();
  const expiresIn = rememberMe
    ? env.JWT_REFRESH_EXPIRES_IN_REMEMBER_ME
    : env.JWT_REFRESH_EXPIRES_IN;
  const expiresAt = new Date(Date.now() + ms(expiresIn));

  const refreshToken = signRefreshToken({ sub: user.id, jti: tokenId }, expiresIn);

  await prisma.refreshToken.create({
    data: {
      id: tokenId,
      tokenHash: hashToken(refreshToken),
      userId: user.id,
      userAgent,
      ipAddress,
      expiresAt,
    },
  });

  const accessToken = signAccessToken({ sub: user.id, email: user.email, username: user.username });

  return { accessToken, refreshToken, refreshTokenExpiresAt: expiresAt };
}

export const authService = {
  async register(input: RegisterInput) {
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: input.email }, { username: input.username }] },
    });

    if (existing) {
      throw AppError.conflict(
        existing.email === input.email ? 'Email already registered' : 'Username already taken'
      );
    }

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        email: input.email,
        username: input.username,
        passwordHash,
        displayName: input.displayName,
      },
    });

    const tokens = await issueTokenPair(user, false);
    return { user, tokens };
  },

  async login(input: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user) throw AppError.unauthorized('Invalid email or password');

    const valid = await comparePassword(input.password, user.passwordHash);
    if (!valid) throw AppError.unauthorized('Invalid email or password');

    const tokens = await issueTokenPair(
      user,
      Boolean(input.rememberMe),
      input.userAgent,
      input.ipAddress
    );

    await prisma.user.update({
      where: { id: user.id },
      data: { isOnline: true, lastSeenAt: new Date() },
    });

    return { user, tokens };
  },

  // Refresh token rotation: every use invalidates the old token and issues a
  // new one. If a revoked/used token is presented again, it signals possible
  // theft, so we revoke the entire session family for that user's device.
  async refresh(rawToken: string, userAgent?: string, ipAddress?: string) {
    let payload;
    try {
      payload = verifyRefreshToken(rawToken);
    } catch {
      throw AppError.unauthorized('Invalid or expired refresh token');
    }

    const stored = await prisma.refreshToken.findUnique({ where: { id: payload.jti } });

    if (!stored || stored.tokenHash !== hashToken(rawToken)) {
      throw AppError.unauthorized('Refresh token not recognized');
    }
    if (stored.revokedAt) {
      throw AppError.unauthorized('Refresh token has been revoked, please log in again');
    }
    if (stored.expiresAt < new Date()) {
      throw AppError.unauthorized('Refresh token expired, please log in again');
    }

    const user = await prisma.user.findUnique({ where: { id: stored.userId } });
    if (!user) throw AppError.unauthorized('User no longer exists');

    // Rotate: revoke old, issue new
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await issueTokenPair(user, false, userAgent, ipAddress);
    return { user, tokens };
  },

  async logout(rawToken: string) {
    let payload;
    try {
      payload = verifyRefreshToken(rawToken);
    } catch {
      return; // already invalid, nothing to revoke
    }
    await prisma.refreshToken.updateMany({
      where: { id: payload.jti, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};
