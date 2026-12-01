import type { Server as HttpServer } from 'node:http';
import {
  UserStatePatchSchema,
  type AuthenticatedUser,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type SocketData,
} from '@app/shared';
import { Server } from 'socket.io';
import { userFromCookieHeader } from './auth.js';
import type { HouseStore } from './house-store.js';
import type { SessionRepository } from './sessions.js';

export type RealtimeServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

/**
 * Canale realtime: alla connessione invia lo stato completo della casa,
 * poi solo gli aggiornamenti. Accetta solo utenti con sessione valida.
 */
export function attachRealtime(
  httpServer: HttpServer,
  deps: {
    store: HouseStore;
    sessions: SessionRepository;
    onConnect?: (user: AuthenticatedUser) => void;
  },
): RealtimeServer {
  const { store, sessions, onConnect } = deps;
  const io: RealtimeServer = new Server(httpServer, {
    serveClient: false,
    // Stessa origine (servito dietro lo stesso dominio): niente CORS aperto.
    cors: { origin: false },
  });

  const connections = new Map<string, number>();

  io.use((socket, next) => {
    const user = userFromCookieHeader(socket.request.headers.cookie, sessions);
    if (!user) {
      next(new Error('unauthorized'));
      return;
    }
    socket.data.user = user;
    next();
  });

  // L'iscrizione termina con store.dispose() alla chiusura dell'app.
  store.subscribe({
    userUpdated(user) {
      io.emit('user:updated', user);
    },
  });

  io.on('connection', (socket) => {
    const { userId } = socket.data.user;
    onConnect?.(socket.data.user);
    connections.set(userId, (connections.get(userId) ?? 0) + 1);
    store.setOnline(userId, true);
    socket.emit('house:snapshot', store.snapshot());

    socket.on('user:patch', (raw: unknown) => {
      const parsed = UserStatePatchSchema.safeParse(raw);
      if (parsed.success) store.applyPatch(userId, parsed.data);
    });

    socket.on('disconnect', () => {
      const remaining = (connections.get(userId) ?? 1) - 1;
      if (remaining > 0) {
        connections.set(userId, remaining);
      } else {
        connections.delete(userId);
        store.setOnline(userId, false);
      }
    });
  });

  return io;
}
