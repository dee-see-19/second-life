import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ClientToServerEvents, HouseState, ServerToClientEvents, UserState } from '@app/shared';
import { io as connect, type Socket } from 'socket.io-client';
import { createServer, type SecondLifeServer } from './app.js';
import { cookieFrom, testConfig } from './test-utils.js';
import type { NewUserCredentials } from './users.js';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

describe('canale realtime', () => {
  let server: SecondLifeServer;
  let baseUrl: string;
  let marco: NewUserCredentials;
  let giulia: NewUserCredentials;
  const sockets: ClientSocket[] = [];

  beforeEach(async () => {
    server = createServer(testConfig());
    marco = server.users.create('marco', 'Marco');
    giulia = server.users.create('giulia', 'Giulia');
    await server.app.listen({ host: '127.0.0.1', port: 0 });
    const { port } = server.app.server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.disconnect();
    await server.app.close();
  });

  async function sessionCookie(accessKey: string): Promise<string> {
    const res = await server.app.inject({ method: 'POST', url: '/api/auth/login', payload: { key: accessKey } });
    return cookieFrom(res.headers['set-cookie']);
  }

  /** Si connette e attende lo snapshot iniziale della casa. */
  async function connectAs(accessKey: string): Promise<{ socket: ClientSocket; snapshot: HouseState }> {
    const cookie = await sessionCookie(accessKey);
    const socket: ClientSocket = connect(baseUrl, {
      transports: ['websocket'],
      extraHeaders: { cookie },
      reconnection: false,
    });
    sockets.push(socket);
    const snapshot = await new Promise<HouseState>((resolve, reject) => {
      socket.once('house:snapshot', resolve);
      socket.once('connect_error', reject);
    });
    return { socket, snapshot };
  }

  function nextUpdate(socket: ClientSocket, match: (u: UserState) => boolean): Promise<UserState> {
    return new Promise((resolve) => {
      const handler = (user: UserState) => {
        if (!match(user)) return;
        socket.off('user:updated', handler);
        resolve(user);
      };
      socket.on('user:updated', handler);
    });
  }

  it('respinge connessioni senza login', async () => {
    const socket: ClientSocket = connect(baseUrl, { transports: ['websocket'], reconnection: false });
    sockets.push(socket);
    const error = await new Promise<Error>((resolve) => socket.once('connect_error', resolve));
    expect(error.message).toBe('unauthorized');
  });

  it('invia lo stato completo alla connessione e segna online', async () => {
    const { snapshot } = await connectAs(marco.accessKey);
    expect(Object.keys(snapshot.users).sort()).toEqual(['giulia', 'marco']);
    expect(server.store.getUser('marco')?.online).toBe(true);
  });

  it('un webhook raggiunge due client in meno di 200 ms', async () => {
    const a = await connectAs(marco.accessKey);
    const b = await connectAs(giulia.accessKey);
    const isSleeping = (u: UserState) => u.userId === 'marco' && u.activity === 'sleeping';
    const received = Promise.all([nextUpdate(a.socket, isSleeping), nextUpdate(b.socket, isSleeping)]);

    const started = performance.now();
    const res = await fetch(`${baseUrl}/api/webhook/state`, {
      method: 'POST',
      headers: { authorization: `Bearer ${marco.webhookToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ presence: 'home', activity: 'sleeping' }),
    });
    expect(res.status).toBe(200);
    const [forA, forB] = await received;
    const elapsed = performance.now() - started;

    expect(forA.room).toBe('bedroom');
    expect(forB.room).toBe('bedroom');
    expect(elapsed).toBeLessThan(200);
  });

  it("un amico può impostare il proprio stato dall'app", async () => {
    const a = await connectAs(marco.accessKey);
    const b = await connectAs(giulia.accessKey);
    const update = nextUpdate(a.socket, (u) => u.userId === 'giulia' && u.activity === 'bathroom');
    b.socket.emit('user:patch', { activity: 'bathroom' });
    expect((await update).room).toBe('bathroom');
  });

  it('segna offline quando chiude tutte le connessioni', async () => {
    const a = await connectAs(marco.accessKey);
    const b = await connectAs(giulia.accessKey);
    const offline = nextUpdate(b.socket, (u) => u.userId === 'marco' && !u.online);
    a.socket.disconnect();
    expect((await offline).online).toBe(false);
  });
});
