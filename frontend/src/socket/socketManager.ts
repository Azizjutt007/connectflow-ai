import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from '../api/client';

let socket: Socket | null = null;

// Central place to create/destroy the single Socket.IO connection for the
// app. Called from AuthProvider once we have an access token, and torn down
// on logout — components subscribe to `getSocket()` rather than each
// managing their own connection.
export function connectSocket(accessToken: string): Socket {
  if (socket?.connected) return socket;

  socket = io(API_BASE_URL, {
    auth: { token: accessToken },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
