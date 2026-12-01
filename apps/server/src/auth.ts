import type { AuthenticatedUser } from '@app/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { SESSION_COOKIE, parseCookies } from './cookies.js';
import type { SessionRepository } from './sessions.js';
import type { UserRepository } from './users.js';

export function userFromCookieHeader(
  cookieHeader: string | undefined,
  sessions: SessionRepository,
): AuthenticatedUser | null {
  const sessionId = parseCookies(cookieHeader).get(SESSION_COOKIE);
  return sessionId ? sessions.findUser(sessionId) : null;
}

export function bearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1] ?? null;
}

export function webhookUser(request: FastifyRequest, users: UserRepository): AuthenticatedUser | null {
  const token = bearerToken(request);
  return token ? users.findByWebhookToken(token) : null;
}

export function sendUnauthorized(reply: FastifyReply, message = 'Accesso non autorizzato'): FastifyReply {
  return reply.code(401).send({ error: 'unauthorized', message });
}
