# Avanzamento

| Fase | Contenuto | Stato |
|---|---|---|
| 0 | Fondamenta: monorepo, contratto dati, PWA base, controlli automatici | ✅ codice pronto, in verifica su GitHub Actions |
| 1 | Server realtime, login amici, webhook stato | ⏳ |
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
- **Versioning**: GitHub `dee-see-19/second-life`, un branch di ripristino `fase-N` per fase; CI su GitHub Actions perché la sessione di sviluppo non può scaricare pacchetti npm.

## TODO aperti

- Committare `pnpm-lock.yaml` appena una sessione con accesso al registry npm lo genera.
- Riferimento stile "visionquest": chiedere link/screenshot al proprietario.
- Scegliere il provider BPM (fase 4).

## Fase 0 — dettaglio

- `packages/shared`: stanze, attività, stato utente/casa, musica/jam, eventi realtime, con test.
- `apps/server`: Fastify con `/api/health`, in ascolto su `0.0.0.0:3001`, con test.
- `apps/web`: React + Vite + Tailwind + PWA installabile, mostra lo stato del server e la mappa attività → stanza.
- `.github/workflows/ci.yml`: lint, tipi, test e build a ogni push.
