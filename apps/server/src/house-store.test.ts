import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserState } from '@app/shared';
import { openDatabase, type Database } from './db.js';
import { HouseStore } from './house-store.js';
import { UserRepository } from './users.js';

describe('HouseStore', () => {
  let db: Database;
  let users: UserRepository;

  beforeEach(() => {
    vi.useFakeTimers();
    db = openDatabase(':memory:');
    users = new UserRepository(db);
    users.create('marco', 'Marco');
    users.create('giulia', 'Giulia');
  });

  afterEach(() => {
    db.close();
    vi.useRealTimers();
  });

  it('crea uno stato iniziale per ogni utente registrato', () => {
    const store = new HouseStore(db, { activityDebounceMs: 0 });
    store.load(users.list());
    const snapshot = store.snapshot();
    expect(Object.keys(snapshot.users).sort()).toEqual(['giulia', 'marco']);
    expect(snapshot.users.marco).toMatchObject({ presence: 'away', online: false });
  });

  it('notifica e salva le modifiche, e le ricarica al riavvio', () => {
    const store = new HouseStore(db, { activityDebounceMs: 0 });
    store.load(users.list());
    const updates: UserState[] = [];
    store.subscribe({ userUpdated: (u) => updates.push(u) });

    expect(store.applyPatch('marco', { presence: 'home', activity: 'working' }).status).toBe('applied');
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ userId: 'marco', room: 'office' });

    expect(store.applyPatch('marco', { activity: 'working' }).status).toBe('unchanged');
    expect(updates).toHaveLength(1);

    const reloaded = new HouseStore(db, { activityDebounceMs: 0 });
    reloaded.load(users.list());
    expect(reloaded.getUser('marco')).toMatchObject({ activity: 'working', room: 'office', online: false });
  });

  it('evita le oscillazioni rapide di attività', () => {
    const store = new HouseStore(db, { activityDebounceMs: 3000 });
    store.load(users.list());
    const updates: UserState[] = [];
    store.subscribe({ userUpdated: (u) => updates.push(u) });

    expect(store.applyPatch('marco', { activity: 'working' }).status).toBe('applied');
    vi.advanceTimersByTime(500);
    expect(store.applyPatch('marco', { activity: 'bathroom' }).status).toBe('deferred');
    vi.advanceTimersByTime(500);
    // L'ultimo cambio vince: "bagno" viene scartato a favore di "lavoro".
    expect(store.applyPatch('marco', { activity: 'working' }).status).toBe('deferred');
    expect(store.getUser('marco')?.activity).toBe('working');

    vi.advanceTimersByTime(2000);
    expect(store.getUser('marco')?.activity).toBe('working');
    expect(updates).toHaveLength(1);

    vi.advanceTimersByTime(5000);
    expect(store.applyPatch('marco', { activity: 'sleeping' }).status).toBe('applied');
    store.dispose();
  });

  it('applica subito la parte non legata alla stanza anche durante la finestra', () => {
    const store = new HouseStore(db, { activityDebounceMs: 3000 });
    store.load(users.list());
    store.applyPatch('marco', { presence: 'home', activity: 'working' });
    const result = store.applyPatch('marco', { activity: 'eating', presence: 'away' });
    expect(result.status).toBe('deferred');
    expect(store.getUser('marco')).toMatchObject({ presence: 'away', activity: 'working' });
    vi.advanceTimersByTime(3000);
    expect(store.getUser('marco')).toMatchObject({ activity: 'eating', room: 'kitchen' });
    store.dispose();
  });

  it('traccia chi è online', () => {
    const store = new HouseStore(db, { activityDebounceMs: 0 });
    store.load(users.list());
    store.setOnline('giulia', true);
    expect(store.getUser('giulia')?.online).toBe(true);
  });
});
