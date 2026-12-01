import path from 'node:path';

export interface ServerConfig {
  host: string;
  port: number;
  /** Percorso del file SQLite (":memory:" nei test). */
  dbPath: string;
  /** Cookie solo su HTTPS: true in produzione dietro il reverse proxy. */
  cookieSecure: boolean;
  /** Durata della sessione di login. */
  sessionTtlMs: number;
  /** Finestra anti-oscillazione per i cambi di attività. */
  activityDebounceMs: number;
}

function parseIntInRange(name: string, raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} non valida: "${raw}"`);
  }
  return value;
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes', 'si', 'sì'].includes(raw.toLowerCase());
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const production = env.NODE_ENV === 'production';
  return {
    // 0.0.0.0 = raggiungibile anche dallo smartphone sulla stessa Wi-Fi.
    host: env.HOST ?? '0.0.0.0',
    port: parseIntInRange('PORT', env.PORT, 3001, 1, 65_535),
    dbPath: env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'second-life.sqlite'),
    cookieSecure: parseBool(env.COOKIE_SECURE, production),
    sessionTtlMs: parseIntInRange('SESSION_TTL_DAYS', env.SESSION_TTL_DAYS, 90, 1, 3650) * DAY_MS,
    activityDebounceMs: parseIntInRange('ACTIVITY_DEBOUNCE_MS', env.ACTIVITY_DEBOUNCE_MS, 3000, 0, 600_000),
  };
}
