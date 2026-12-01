import Fastify, { type FastifyInstance } from 'fastify';
import {
  LoginRequestSchema,
  SHARED_VERSION,
  UserStatePatchSchema,
  type AuthenticatedUser,
  type HealthResponse,
} from '@app/shared';
import { sendUnauthorized, userFromCookieHeader, webhookUser } from './auth.js';
import type { ServerConfig } from './config.js';
import { SESSION_COOKIE, parseCookies, serializeSessionCookie } from './cookies.js';
import { openDatabase, type Database } from './db.js';
import { HouseStore } from './house-store.js';
import { attachRealtime, type RealtimeServer } from './realtime.js';
import { SessionRepository } from './sessions.js';
import { UserRepository } from './users.js';

export interface SecondLifeServer {
  app: FastifyInstance;
  io: RealtimeServer;
  db: Database;
  users: UserRepository;
  sessions: SessionRepository;
  store: HouseStore;
}

const HOUR_MS = 60 * 60 * 1000;

export function createServer(config: ServerConfig, options: { logger?: boolean } = {}): SecondLifeServer {
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 64 * 1024, trustProxy: true });
  const db = openDatabase(config.dbPath);
  const users = new UserRepository(db);
  const sessions = new SessionRepository(db, config.sessionTtlMs);
  const store = new HouseStore(db, { activityDebounceMs: config.activityDebounceMs });
  store.load(users.list());
  sessions.purgeExpired();

  /** Garantisce che gli utenti aggiunti da riga di comando a server acceso compaiano nella casa. */
  const syncHouse = (): void => {
    for (const user of users.list()) store.addUser(user);
  };
  const ensureInHouse = (user: AuthenticatedUser): AuthenticatedUser => {
    syncHouse();
    return user;
  };
  const sessionUser = (cookieHeader: string | undefined): AuthenticatedUser | null => {
    const user = userFromCookieHeader(cookieHeader, sessions);
    return user ? ensureInHouse(user) : null;
  };

  app.get('/api/health', async (): Promise<HealthResponse> => ({
    status: 'ok',
    service: 'second-life-server',
    sharedVersion: SHARED_VERSION,
    time: Date.now(),
  }));

  app.post('/api/auth/login', async (request, reply) => {
    const parsed = LoginRequestSchema.safeParse(request.body);
    if (!parsed.success) return sendUnauthorized(reply, 'Chiave di accesso mancante o non valida');
    const user = users.findByAccessKey(parsed.data.key);
    if (!user) return sendUnauthorized(reply, 'Chiave di accesso non valida');
    ensureInHouse(user);
    const { sessionId } = sessions.create(user.userId);
    reply.header(
      'set-cookie',
      serializeSessionCookie(sessionId, { maxAgeMs: config.sessionTtlMs, secure: config.cookieSecure }),
    );
    return { user };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const sessionId = parseCookies(request.headers.cookie).get(SESSION_COOKIE);
    if (sessionId) sessions.delete(sessionId);
    reply.header('set-cookie', serializeSessionCookie('', { maxAgeMs: 0, secure: config.cookieSecure }));
    return { ok: true };
  });

  app.get('/api/me', async (request, reply) => {
    const user = sessionUser(request.headers.cookie);
    return user ? { user } : sendUnauthorized(reply);
  });

  app.get('/api/house', async (request, reply) => {
    const user = sessionUser(request.headers.cookie);
    return user ? store.snapshot() : sendUnauthorized(reply);
  });

  /**
   * Webhook per le automazioni del telefono (MacroDroid, Tasker, domotica).
   * Header: Authorization: Bearer <token personale>
   * Corpo:  { "activity": "sleeping" } oppure { "presence": "home" } ecc.
   */
  app.post('/api/webhook/state', async (request, reply) => {
    const user = webhookUser(request, users);
    if (!user) return sendUnauthorized(reply, 'Token del webhook mancante o non valido');
    ensureInHouse(user);
    const parsed = UserStatePatchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', message: parsed.error.message });
    }
    const result = store.applyPatch(user.userId, parsed.data);
    return reply.code(result.status === 'deferred' ? 202 : 200).send(result);
  });

  const io = attachRealtime(app.server, { store, sessions, onConnect: syncHouse });

  const purgeTimer = setInterval(() => sessions.purgeExpired(), 24 * HOUR_MS);
  purgeTimer.unref();

  // Prima chiude le connessioni realtime, così lo spegnimento del server non resta appeso.
  app.addHook('preClose', async () => {
    io.disconnectSockets(true);
    io.engine.close();
  });

  app.addHook('onClose', async () => {
    clearInterval(purgeTimer);
    store.dispose();
    db.close();
  });

  return { app, io, db, users, sessions, store };
}
