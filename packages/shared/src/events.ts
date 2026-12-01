import type { HouseState, UserId, UserState, UserStatePatch } from './state.js';
import type { JamState } from './music.js';

/** Eventi realtime server → client (Socket.IO). */
export interface ServerToClientEvents {
  'house:snapshot': (state: HouseState) => void;
  'user:updated': (user: UserState) => void;
  'jam:updated': (jam: JamState) => void;
}

/** Eventi realtime client → server (Socket.IO). */
export interface ClientToServerEvents {
  'user:patch': (patch: UserStatePatch) => void;
  'jam:join': () => void;
  'jam:leave': () => void;
}

/** Dati associati a ogni connessione realtime autenticata. */
export interface SocketData {
  user: AuthenticatedUser;
}

export interface HealthResponse {
  status: 'ok';
  service: 'second-life-server';
  sharedVersion: string;
  time: number;
}

export interface AuthenticatedUser {
  userId: UserId;
  displayName: string;
}
