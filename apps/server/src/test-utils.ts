import type { ServerConfig } from './config.js';

export function testConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    host: '127.0.0.1',
    port: 0,
    dbPath: ':memory:',
    cookieSecure: false,
    sessionTtlMs: 60_000,
    activityDebounceMs: 0,
    ...overrides,
  };
}

/** Estrae "nome=valore" dal primo header Set-Cookie. */
export function cookieFrom(setCookie: string | string[] | number | undefined): string {
  const header = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (typeof header !== 'string') throw new Error('Set-Cookie mancante');
  const pair = header.split(';')[0];
  if (!pair) throw new Error('Set-Cookie malformato');
  return pair;
}
