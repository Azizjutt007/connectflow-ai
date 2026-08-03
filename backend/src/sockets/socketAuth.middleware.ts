import { Socket } from 'socket.io';
import { ExtendedError } from 'socket.io/dist/namespace';
import { verifyAccessToken } from '../utils/jwt';
import { AuthenticatedUser } from '../types';

export interface AuthenticatedSocket extends Socket {
  user: AuthenticatedUser;
}

// Runs once per connection attempt, before any events are accepted.
// Rejects the handshake outright if the access token is missing/invalid,
// rather than letting an unauthenticated socket connect and then checking
// per-event (which is easy to forget on a new event handler).
export function socketAuthMiddleware(
  socket: Socket,
  next: (err?: ExtendedError) => void
): void {
  const token =
    socket.handshake.auth?.token ||
    (socket.handshake.headers.authorization as string | undefined)?.replace('Bearer ', '');

  if (!token) {
    return next(new Error('AUTH_REQUIRED: No access token provided'));
  }

  try {
    const payload = verifyAccessToken(token);
    (socket as AuthenticatedSocket).user = {
      id: payload.sub,
      email: payload.email,
      username: payload.username,
    };
    next();
  } catch {
    next(new Error('AUTH_INVALID: Access token is invalid or expired'));
  }
}
