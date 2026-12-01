import { afterAll, describe, expect, it } from 'vitest';
import { SHARED_VERSION, type HealthResponse } from '@app/shared';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';

describe('server', () => {
  const app = buildApp();
  afterAll(() => app.close());

  it('risponde su /api/health con la versione del contratto condiviso', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json<HealthResponse>();
    expect(body.status).toBe('ok');
    expect(body.sharedVersion).toBe(SHARED_VERSION);
  });

  it('ascolta su tutte le interfacce di default', () => {
    expect(loadConfig({})).toEqual({ host: '0.0.0.0', port: 3001 });
    expect(() => loadConfig({ PORT: 'abc' })).toThrow();
  });
});
