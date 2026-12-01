import { useEffect, useState } from 'react';
import {
  ACTIVITY_LABELS,
  ACTIVITY_ROOM,
  ROOM_LABELS,
  SHARED_VERSION,
  type Activity,
  type HealthResponse,
} from '@app/shared';

type ServerStatus =
  | { kind: 'loading' }
  | { kind: 'ok'; health: HealthResponse }
  | { kind: 'error'; message: string };

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    value.status === 'ok' &&
    'sharedVersion' in value &&
    typeof value.sharedVersion === 'string'
  );
}

function useServerStatus(): ServerStatus {
  const [status, setStatus] = useState<ServerStatus>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body: unknown = await res.json();
        if (!isHealthResponse(body)) throw new Error('Risposta inattesa dal server');
        setStatus({ kind: 'ok', health: body });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
      });
    return () => controller.abort();
  }, []);

  return status;
}

export function App() {
  const status = useServerStatus();
  const activities = Object.keys(ACTIVITY_ROOM) as Activity[];

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-6 p-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <header>
        <h1 className="text-3xl font-bold text-amber-400">Second Life</h1>
        <p className="text-stone-400">Fase 0 — le fondamenta della casa</p>
      </header>

      <section className="rounded-2xl bg-stone-800 p-4">
        <h2 className="mb-2 font-semibold">Collegamento al server</h2>
        {status.kind === 'loading' && <p className="text-stone-400">Controllo in corso…</p>}
        {status.kind === 'ok' && (
          <p className="text-emerald-400">
            ✓ Server raggiungibile (contratto v{status.health.sharedVersion}
            {status.health.sharedVersion === SHARED_VERSION ? ', allineato' : ', NON allineato'})
          </p>
        )}
        {status.kind === 'error' && (
          <p className="text-red-400">✗ Server non raggiungibile: {status.message}</p>
        )}
      </section>

      <section className="rounded-2xl bg-stone-800 p-4">
        <h2 className="mb-2 font-semibold">Stanze della casa</h2>
        <ul className="space-y-1 text-sm">
          {activities.map((activity) => (
            <li key={activity} className="flex justify-between">
              <span>{ACTIVITY_LABELS[activity]}</span>
              <span className="text-stone-400">→ {ROOM_LABELS[ACTIVITY_ROOM[activity]]}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
