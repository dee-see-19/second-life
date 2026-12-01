# Avanzamento

| Fase | Contenuto | Stato |
|---|---|---|
| 0 | Fondamenta: monorepo, contratto dati, PWA base, controlli automatici | ✅ completata (CI verde) |
| 1 | Server realtime, login amici, webhook stato | ✅ completata (CI verde, 34 test) |
| 2 | Casa 3D low-poly (greybox) + UI mobile + pannello debug | ⏳ |
| 3 | Avatar, percorsi tra stanze, ballo a ritmo | ⏳ |
| 4 | Spotify: stato musica, BPM, jam virtuale | ⏳ |
| 5 | Automazioni Android, deploy su VPS | ⏳ |

## Decisioni prese

- **Casa condivisa a stanze a tema** (soggiorno, camera, bagno, ufficio, cucina). Ogni amico ha il suo avatar che va nella stanza legata alla sua attività (`ACTIVITY_ROOM` in `packages/shared`).
- **Grafica low-poly** con modelli 3D gratuiti (licenza CC0, es. Kenney / Poly Pizza): niente Blender, niente lightmap realistiche.
- **Musica**: jam virtuale con Spotify Web Playback SDK (il browser diventa un dispositivo Spotify). Richiede Premium completo per ogni partecipante; app in Development Mode = max 5 utenti autorizzati. Ripiego: Ghost Sync via Web API. Da verificare con un test rapido prima della fase 4 (segnalazioni di problemi dell'SDK in Development Mode dal 2026).
- **BPM**: l'endpoint audio-features di Spotify non è disponibile per le app nuove → servizio BPM esterno + cache + fallback 115.
- **Hosting**: VPS economico in affitto (preferenza Contabo; Hetzner CX23 se torna ordinabile).
- **Database**: SQLite integrato in Node (`node:sqlite`), niente moduli nativi da compilare.
- **Accesso**: ogni amico ha un link personale con chiave d'accesso (niente password) e un token webhook separato; nel DB solo hash. Gestione con `pnpm --filter @app/server user …`.
- **Esiti CI** pubblicati sul branch `ci-results` (status.txt, latest.log, pnpm-lock.yaml) perché la sessione di sviluppo non può leggere la pagina Actions. Sviluppo di ogni fase su `dev/fase-N`, poi merge su `main`.
- **Versioning**: GitHub `dee-see-19/second-life`, un branch di ripristino `fase-N` per fase; CI su GitHub Actions perché la sessione di sviluppo non può scaricare pacchetti npm.

## TODO aperti

- Messa online anticipata su VPS (accordata col proprietario) prima/durante la Fase 2.
- Avviso `Ignored build scripts: esbuild` di pnpm: innocuo, eventualmente `onlyBuiltDependencies`.
- Riferimento stile "visionquest": chiedere link/screenshot al proprietario.
- Scegliere il provider BPM (fase 4).

## Fase 0 — dettaglio

- `packages/shared`: stanze, attività, stato utente/casa, musica/jam, eventi realtime, con test.
- `apps/server`: Fastify con `/api/health`, in ascolto su `0.0.0.0:3001`, con test.
- `apps/web`: React + Vite + Tailwind + PWA installabile, mostra lo stato del server e la mappa attività → stanza.
- `.github/workflows/ci.yml`: lint, tipi, test e build a ogni push.

## Fase 1 — dettaglio

- `apps/server/src/db.ts`: SQLite + migrazioni (utenti, sessioni, stato utenti, kv).
- `users.ts` / `sessions.ts` / `cookies.ts` / `auth.ts`: accesso a lista chiusa (max 5), cookie HttpOnly, token webhook.
- `house-rules.ts`: regole pure (sonno non disturbato dalla musica, musica ↔ "ascolta musica", rientro a casa, stanza dedotta dall'attività).
- `house-store.ts`: stato in memoria + persistenza + anti-oscillazione (3 s, vince l'ultimo).
- `realtime.ts`: Socket.IO autenticato (snapshot, `user:updated`, online/offline, `user:patch` dall'app).
- API: `/api/auth/login|logout`, `/api/me`, `/api/house`, `/api/webhook/state` → vedi `docs/webhook.md`.
- Test: webhook → 2 client in < 200 ms; 401 senza autenticazione.
