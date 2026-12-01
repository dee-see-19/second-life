import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SHARED_VERSION, type HealthResponse, type HouseState } from '@app/shared';
import { createServer, type SecondLifeServer } from './app.js';
import { loadConfig } from './config.js';
import type { NewUserCredentials } from './users.js';
import { cookieFrom, testConfig } from './test-utils.js';

describe('API HTTP', () => {
  let server: SecondLifeServer;
  let marco: NewUserCredentials;

  beforeEach(() => {
    server = createServer(testConfig());
    marco = server.users.create('marco', 'Marco');
  });

  afterEach(() => server.app.close());

  async function login(key: string) {
    return server.app.inject({ method: 'POST', url: '/api/auth/login', payload: { key } });
  }

  it('risponde su /api/health con la versione del contratto condiviso', async () => {
    const res = await server.app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json<HealthResponse>().sharedVersion).toBe(SHARED_VERSION);
  });

  it('legge la configurazione con valori di default sensati', () => {
    expect(loadConfig({})).toMatchObject({ host: '0.0.0.0', port: 3001, cookieSecure: false });
    expect(loadConfig({ NODE_ENV: 'production' }).cookieSecure).toBe(true);
    expect(() => loadConfig({ PORT: 'abc' })).toThrow();
  });

  it('fa entrare con la chiave giusta e respinge le altre', async () => {
    expect((await login('chiave-sbagliata-ma-lunga-abbastanza')).statusCode).toBe(401);
    expect((await login('')).statusCode).toBe(401);

    const res = await login(marco.accessKey);
    expect(res.statusCode).toBe(200);
    const setCookie = res.headers['set-cookie'];
    expect(String(setCookie)).toContain('HttpOnly');

    const me = await server.app.inject({ method: 'GET', url: '/api/me', headers: { cookie: cookieFrom(setCookie) } });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toEqual({ user: { userId: 'marco', displayName: 'Marco' } });
  });

  it('protegge stato della casa e profilo', async () => {
    expect((await server.app.inject({ method: 'GET', url: '/api/me' })).statusCode).toBe(401);
    expect((await server.app.inject({ method: 'GET', url: '/api/house' })).statusCode).toBe(401);
  });

  it('chiude la sessione al logout', async () => {
    const cookie = cookieFrom((await login(marco.accessKey)).headers['set-cookie']);
    await server.app.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } });
    expect((await server.app.inject({ method: 'GET', url: '/api/me', headers: { cookie } })).statusCode).toBe(401);
  });

  describe('webhook', () => {
    const post = (payload: unknown, token?: string) =>
      server.app.inject({
        method: 'POST',
        url: '/api/webhook/state',
        payload: payload as Record<string, unknown>,
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });

    it('respinge richieste senza token o con token errato (401)', async () => {
      expect((await post({ activity: 'sleeping' })).statusCode).toBe(401);
      expect((await post({ activity: 'sleeping' }, marco.accessKey)).statusCode).toBe(401);
    });

    it('respinge dati non validi (400)', async () => {
      expect((await post({ activity: 'volare' }, marco.webhookToken)).statusCode).toBe(400);
      expect((await post({}, marco.webhookToken)).statusCode).toBe(400);
    });

    it("aggiorna lo stato dell'utente giusto", async () => {
      const res = await post({ presence: 'home', activity: 'sleeping' }, marco.webhookToken);
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: 'applied', user: { userId: 'marco', room: 'bedroom' } });

      const cookie = cookieFrom((await login(marco.accessKey)).headers['set-cookie']);
      const house = await server.app.inject({ method: 'GET', url: '/api/house', headers: { cookie } });
      expect(house.json<HouseState>().users.marco).toMatchObject({ activity: 'sleeping', presence: 'home' });
    });

    it('accetta utenti aggiunti mentre il server è acceso', async () => {
      const giulia = server.users.create('giulia', 'Giulia');
      const res = await post({ activity: 'working' }, giulia.webhookToken);
      expect(res.statusCode).toBe(200);
      expect(server.store.getUser('giulia')?.room).toBe('office');
    });
  });
});
