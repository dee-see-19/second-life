import {
  EnvironmentStateSchema,
  UserStateSchema,
  type AuthenticatedUser,
  type EnvironmentState,
  type HouseState,
  type JamState,
  type UserState,
  type UserStatePatch,
} from '@app/shared';
import type { Database } from './db.js';
import { reduceUserState, sameUserState, splitActivityPatch } from './house-rules.js';

export interface HouseStoreListener {
  userUpdated(user: UserState): void;
}

export type PatchResult =
  | { status: 'applied'; user: UserState }
  | { status: 'unchanged'; user: UserState }
  /** Il cambio di attività arriverà alla fine della finestra anti-oscillazione. */
  | { status: 'deferred'; user: UserState; applyAt: number };

interface PendingActivity {
  patch: UserStatePatch;
  timer: ReturnType<typeof setTimeout>;
  applyAt: number;
}

const DEFAULT_ENVIRONMENT: EnvironmentState = { daylight: 1, weather: 'clear', temperatureC: null };
const INACTIVE_JAM: JamState = { active: false, djUserId: null, listenerUserIds: [], music: null };

function defaultUserState(user: AuthenticatedUser, now: number): UserState {
  return {
    userId: user.userId,
    displayName: user.displayName,
    presence: 'away',
    activity: 'idle',
    room: 'living_room',
    music: null,
    online: false,
    updatedAt: now,
  };
}

/**
 * Stato della casa in memoria, salvato su SQLite a ogni modifica.
 * Unico punto da cui passano tutti i cambi di stato (webhook, app, timer).
 */
export class HouseStore {
  private readonly users = new Map<string, UserState>();
  private readonly lastActivityChangeAt = new Map<string, number>();
  private readonly pending = new Map<string, PendingActivity>();
  private readonly listeners = new Set<HouseStoreListener>();
  private environment: EnvironmentState = DEFAULT_ENVIRONMENT;
  private jam: JamState = INACTIVE_JAM;
  private updatedAt = Date.now();

  constructor(
    private readonly db: Database,
    private readonly options: { activityDebounceMs: number },
  ) {}

  /** Carica lo stato salvato per gli utenti registrati (tutti offline all'avvio). */
  load(registered: readonly AuthenticatedUser[]): void {
    const now = Date.now();
    const select = this.db.prepare('SELECT state_json FROM user_state WHERE user_id = ?');
    this.users.clear();
    for (const user of registered) {
      const row = select.get(user.userId);
      let state = defaultUserState(user, now);
      if (row && typeof row.state_json === 'string') {
        const parsed = UserStateSchema.safeParse(JSON.parse(row.state_json));
        if (parsed.success) state = parsed.data;
      }
      this.users.set(user.userId, { ...state, displayName: user.displayName, online: false });
    }

    const env = this.db.prepare("SELECT value FROM kv WHERE key = 'environment'").get();
    if (env && typeof env.value === 'string') {
      const parsed = EnvironmentStateSchema.safeParse(JSON.parse(env.value));
      if (parsed.success) this.environment = parsed.data;
    }
  }

  /** Aggiunge un utente registrato dopo l'avvio. */
  addUser(user: AuthenticatedUser): void {
    if (!this.users.has(user.userId)) this.commit(defaultUserState(user, Date.now()));
  }

  subscribe(listener: HouseStoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  snapshot(): HouseState {
    return structuredClone({
      users: Object.fromEntries(this.users),
      environment: this.environment,
      jam: this.jam,
      updatedAt: this.updatedAt,
    });
  }

  getUser(userId: string): UserState | null {
    const user = this.users.get(userId);
    return user ? structuredClone(user) : null;
  }

  applyPatch(userId: string, patch: UserStatePatch): PatchResult {
    const current = this.users.get(userId);
    if (!current) throw new Error(`Utente "${userId}" non presente nella casa`);

    const now = Date.now();
    const { activityPart, rest } = splitActivityPatch(patch);
    const last = this.lastActivityChangeAt.get(userId);
    const insideWindow =
      activityPart !== null && last !== undefined && now - last < this.options.activityDebounceMs;

    if (!insideWindow) {
      this.cancelPending(userId);
      return this.applyNow(userId, patch, now);
    }

    // Anti-oscillazione: il resto si applica subito, attività/stanza alla fine della finestra.
    const result = rest ? this.applyNow(userId, rest, now) : { status: 'unchanged' as const, user: current };
    const applyAt = (last ?? now) + this.options.activityDebounceMs;
    const merged: UserStatePatch = { ...this.pending.get(userId)?.patch, ...activityPart };
    this.cancelPending(userId);
    const timer = setTimeout(() => {
      this.pending.delete(userId);
      if (this.users.has(userId)) this.applyNow(userId, merged, Date.now());
    }, Math.max(0, applyAt - now));
    timer.unref?.();
    this.pending.set(userId, { patch: merged, timer, applyAt });
    return { status: 'deferred', user: structuredClone(result.user), applyAt };
  }

  setOnline(userId: string, online: boolean): void {
    const current = this.users.get(userId);
    if (!current || current.online === online) return;
    this.commit({ ...current, online });
  }

  dispose(): void {
    for (const userId of [...this.pending.keys()]) this.cancelPending(userId);
    this.listeners.clear();
  }

  private applyNow(userId: string, patch: UserStatePatch, now: number): PatchResult {
    const current = this.users.get(userId);
    if (!current) throw new Error(`Utente "${userId}" non presente nella casa`);
    const next = reduceUserState(current, patch, now);
    if (sameUserState(current, next)) return { status: 'unchanged', user: structuredClone(current) };
    if (next.activity !== current.activity || next.room !== current.room) {
      this.lastActivityChangeAt.set(userId, now);
    }
    this.commit(next);
    return { status: 'applied', user: structuredClone(next) };
  }

  private commit(user: UserState): void {
    this.users.set(user.userId, user);
    this.updatedAt = Date.now();
    // "online" è uno stato di connessione: non va salvato.
    try {
      this.db
        .prepare(
          `INSERT INTO user_state (user_id, state_json) VALUES (?, ?)
           ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json`,
        )
        .run(user.userId, JSON.stringify({ ...user, online: false }));
    } catch {
      // Utente rimosso dal database mentre il server era acceso: resta solo in memoria.
    }
    const copy = structuredClone(user);
    for (const listener of this.listeners) listener.userUpdated(copy);
  }

  private cancelPending(userId: string): void {
    const pending = this.pending.get(userId);
    if (pending) clearTimeout(pending.timer);
    this.pending.delete(userId);
  }
}
