import { UserIdSchema, type AuthenticatedUser, type UserId } from '@app/shared';
import type { Database } from './db.js';
import { generateSecret, hashSecret } from './tokens.js';

export const MAX_USERS = 5;

export interface NewUserCredentials {
  user: AuthenticatedUser;
  /** Da consegnare all'amico: serve per entrare nell'app. Mostrata una sola volta. */
  accessKey: string;
  /** Per le automazioni del telefono (webhook). Mostrato una sola volta. */
  webhookToken: string;
}

function toUser(row: Record<string, unknown> | undefined): AuthenticatedUser | null {
  if (!row) return null;
  const { user_id: userId, display_name: displayName } = row;
  if (typeof userId !== 'string' || typeof displayName !== 'string') return null;
  return { userId, displayName };
}

export class UserRepository {
  constructor(private readonly db: Database) {}

  list(): AuthenticatedUser[] {
    const rows = this.db.prepare('SELECT user_id, display_name FROM users ORDER BY created_at').all();
    return rows.map((row) => toUser(row)).filter((user): user is AuthenticatedUser => user !== null);
  }

  create(userId: string, displayName: string, now: number = Date.now()): NewUserCredentials {
    const id: UserId = UserIdSchema.parse(userId);
    const name = displayName.trim();
    if (name.length === 0 || name.length > 40) throw new Error('Il nome deve avere da 1 a 40 caratteri');
    if (this.list().length >= MAX_USERS) throw new Error(`Massimo ${MAX_USERS} utenti`);

    const accessKey = generateSecret();
    const webhookToken = generateSecret();
    this.db
      .prepare(
        'INSERT INTO users (user_id, display_name, access_key_hash, webhook_token_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(id, name, hashSecret(accessKey), hashSecret(webhookToken), now);
    return { user: { userId: id, displayName: name }, accessKey, webhookToken };
  }

  /** Genera nuove chiavi (quelle vecchie smettono di funzionare e le sessioni vengono chiuse). */
  resetCredentials(userId: string): NewUserCredentials {
    const user = this.findById(userId);
    if (!user) throw new Error(`Utente "${userId}" non trovato`);
    const accessKey = generateSecret();
    const webhookToken = generateSecret();
    this.db
      .prepare('UPDATE users SET access_key_hash = ?, webhook_token_hash = ? WHERE user_id = ?')
      .run(hashSecret(accessKey), hashSecret(webhookToken), user.userId);
    this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.userId);
    return { user, accessKey, webhookToken };
  }

  remove(userId: string): boolean {
    return Number(this.db.prepare('DELETE FROM users WHERE user_id = ?').run(userId).changes) > 0;
  }

  findById(userId: string): AuthenticatedUser | null {
    return toUser(this.db.prepare('SELECT user_id, display_name FROM users WHERE user_id = ?').get(userId));
  }

  findByAccessKey(accessKey: string): AuthenticatedUser | null {
    return toUser(
      this.db.prepare('SELECT user_id, display_name FROM users WHERE access_key_hash = ?').get(hashSecret(accessKey)),
    );
  }

  findByWebhookToken(token: string): AuthenticatedUser | null {
    return toUser(
      this.db.prepare('SELECT user_id, display_name FROM users WHERE webhook_token_hash = ?').get(hashSecret(token)),
    );
  }
}
