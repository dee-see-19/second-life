import type { AuthenticatedUser } from '@app/shared';
import type { Database } from './db.js';
import { generateSecret, hashSecret } from './tokens.js';

export class SessionRepository {
  constructor(
    private readonly db: Database,
    private readonly ttlMs: number,
  ) {}

  /** Crea una sessione e restituisce il valore da mettere nel cookie. */
  create(userId: string, now: number = Date.now()): { sessionId: string; expiresAt: number } {
    const sessionId = generateSecret();
    const expiresAt = now + this.ttlMs;
    this.db
      .prepare('INSERT INTO sessions (session_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .run(hashSecret(sessionId), userId, expiresAt);
    return { sessionId, expiresAt };
  }

  findUser(sessionId: string, now: number = Date.now()): AuthenticatedUser | null {
    const row = this.db
      .prepare(
        `SELECT u.user_id, u.display_name FROM sessions s
         JOIN users u ON u.user_id = s.user_id
         WHERE s.session_hash = ? AND s.expires_at > ?`,
      )
      .get(hashSecret(sessionId), now);
    if (!row || typeof row.user_id !== 'string' || typeof row.display_name !== 'string') return null;
    return { userId: row.user_id, displayName: row.display_name };
  }

  delete(sessionId: string): void {
    this.db.prepare('DELETE FROM sessions WHERE session_hash = ?').run(hashSecret(sessionId));
  }

  purgeExpired(now: number = Date.now()): number {
    return Number(this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now).changes);
  }
}
