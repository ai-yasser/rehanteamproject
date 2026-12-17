import { io, Socket } from 'socket.io-client';
import { API_URL } from './api';

export function createMobileSocket(token: string): Socket {
  return io(API_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });
}
