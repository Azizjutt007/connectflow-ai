export interface AccessTokenPayload {
  sub: string; // user id
  email: string;
  username: string;
}

export interface RefreshTokenPayload {
  sub: string; // user id
  jti: string; // token id (matches RefreshToken.id in DB)
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
}

// Augment Express's Request with the authenticated user set by auth.middleware
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export interface ApiError {
  message: string;
  code: string;
  details?: unknown;
}
