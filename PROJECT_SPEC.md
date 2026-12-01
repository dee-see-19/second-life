# SPECIFICA — SECOND LIFE (casa virtuale 3D privata, mobile-first)

> Versione rivista il 2026-12-01 rispetto alla bozza iniziale: casa condivisa multi-utente, grafica low-poly senza Blender, jam musicale virtuale.

## 1. Protocollo di lavoro

1. **Una fase alla volta.** Alla fine di ogni fase: elenco dei file toccati, istruzioni per provarla dal telefono, aggiornamento di `PROGRESS.md`, commit su `main` + branch di ripristino `fase-N` su GitHub, poi attesa dell'ok del proprietario.
2. **TypeScript strict**, niente `any`. Ogni payload tra server, webhook e web deriva da `packages/shared` (Zod).
3. **Niente scorciatoie**: gestione errori, `dispose` delle risorse WebGL, vincoli di memoria mobile.
4. **Prima i simulatori**: pannello debug per simulare qualsiasi stato prima di collegare sensori e servizi reali.

## 2. Obiettivo

PWA privata per max 5 amici. Una **casa 3D con stanze a tema** (soggiorno, camera da letto, bagno, ufficio, cucina; espandibile). Ogni amico ha un **avatar** che si sposta da solo nella stanza legata al suo stato (dorme → camera, lavora → ufficio, in bagno → bagno, …). Gli stati arrivano da automazioni sul telefono di ciascuno (webhook) o si impostano a mano dall'app. Si può fare una **jam musicale**: chi si unisce ascolta lo stesso brano nello stesso punto; gli avatar ballano a ritmo.

### Vincoli mobile (obbligatori)

- Target 60 fps, minimo 30, su Chrome Android e Safari iOS.
- Canvas con `dpr={[1, 1.5]}`; niente GI realtime, SSR, SSAO.
- Stile **low-poly** con modelli gratuiti CC0 (Kenney, Poly Pizza, Quaternius): illuminazione semplice (luce ambiente/emisfero + 1 direzionale, ombre economiche o finte) e tone mapping ACES/AgX.
- Loader `.glb` con supporto Draco e KTX2 dall'inizio.
- Camera orbitale vincolata, preset ("Casa dall'alto", "Segui il mio avatar", una vista per stanza), tap su un avatar per vederne lo stato. Niente joystick.
- Privacy: nessun endpoint pubblico senza autenticazione. Login a lista chiusa; webhook con token personale per ogni utente.

## 3. Stack

Monorepo **pnpm workspaces**:

- `packages/shared` — schemi Zod + tipi (stanze, attività, stato utente/casa, musica/jam, eventi).
- `apps/server` — Node 22 + TypeScript + **Fastify**, **Socket.IO**, **SQLite** (`better-sqlite3`) per utenti, sessioni, token cifrati, cache BPM.
- `apps/web` — React + Vite + TypeScript, **Three.js + React Three Fiber + drei**, **Zustand**, **Tailwind**, **vite-plugin-pwa**.
- `docker/` — `Dockerfile` + `docker-compose.yml` (con reverse proxy HTTPS, es. Caddy).
- CI: GitHub Actions (lint, tipi, test, build a ogni push).

## 4. Contratto dati

Fonte di verità: `packages/shared/src`. In sintesi:

- `RoomId`: `living_room | bedroom | bathroom | office | kitchen`
- `Activity`: `idle | relaxing | working | sleeping | bathroom | eating | listening_music` → stanza tramite `ACTIVITY_ROOM`
- `UserState`: `userId, displayName, presence (home|away), activity, room, music|null, online, updatedAt`
- `HouseState`: `users{}, environment (daylight, weather, temperatureC), jam, updatedAt`
- `JamState`: `active, djUserId, listenerUserIds[], music|null`
- `UserStatePatch`: patch parziale inviata da webhook/app; se manca `room` il server la deduce dall'attività.

## 5. Fasi

### Fase 0 — Fondamenta
Monorepo, TS strict, ESLint, `packages/shared` con Zod e test, server Fastify con `/api/health`, PWA base, CI.
**Accettazione:** CI verde; `pnpm dev` avvia server e web; il web mostra "server raggiungibile" anche da telefono in Wi-Fi.

### Fase 1 — Server realtime, login, stati
- State manager con persistenza su SQLite, regole di priorità (es. `sleeping` ignora micro-eventi) e debounce.
- Utenti definiti da file/env (max 5) + login con sessione cookie HttpOnly; ogni utente ha un token personale per il webhook.
- `POST /api/webhook/state` (header `Authorization: Bearer <token>`) con `UserStatePatch`.
- Socket.IO autenticato: snapshot alla connessione, aggiornamenti incrementali, stato online/offline.
**Accettazione:** un curl al webhook aggiorna lo stato e due client lo ricevono in <200 ms; richieste non autenticate → 401.

### Fase 2 — Casa 3D low-poly + UI mobile
- Canvas R3F con vincoli mobile, gestione `webglcontextlost`, statistiche FPS in debug.
- Loader asset (Draco + KTX2, transcoder locale in `/public/basis`).
- Casa greybox → arredata con modelli CC0; ogni stanza ha nodi `waypoint_*` e un nome stabile.
- Luce giorno/notte da `environment.daylight`.
- UI: schermata "Entra in casa" (sblocca audio), barra preset camera, scheda stato di ogni amico, pannello debug per simulare qualsiasi stato.
**Accettazione:** fluida su Android e iOS; i preset si muovono con interpolazione morbida; il pannello debug cambia luce e stati all'istante.

### Fase 3 — Avatar, percorsi, ballo
- Avatar rigged CC0 (es. Quaternius/Mixamo), un colore/accessorio per amico; controller indipendente dal modello.
- `houseWaypoints.ts` + grafo di camminamento tra stanze (porte), niente compenetrazioni.
- Animazioni con cross-fade: idle, walk, sit_work, sleep, sit_toilet, eat, dance_slow, dance_groove, dance_energetic.
- Ballo: in jam o mentre ascolta musica, stile da BPM (<95, 95–125, >125) e `timeScale = bpm / bpmBaseAnimazione`.
**Accettazione:** dal pannello debug, cambiando attività gli avatar camminano nella stanza giusta; con 80/118/140 BPM cambia stile e velocità del ballo.

### Fase 4 — Spotify e jam virtuale
- **Test di fattibilità per primo**: verificare che il Web Playback SDK funzioni in Development Mode su Android e iOS.
- OAuth Authorization Code + PKCE per ogni utente; refresh token cifrati su SQLite.
- Stato musica di ciascuno (polling `currently-playing` solo se c'è qualcuno online).
- BPM da servizio esterno con cache su SQLite e fallback 115.
- Jam: interfaccia `MusicSyncProvider`; implementazione 1 = **Web Playback SDK** (la PWA diventa un dispositivo Spotify Connect); implementazione 2 (ripiego) = **Ghost Sync** via `PUT /v1/me/player/play` sull'app Spotify dell'utente, con deep link se non c'è un dispositivo attivo. Posizione: `progressMs + (now - updatedAt)`.
- Vincoli Spotify: Premium completo per tutti, proprietario dell'app con Premium, max 5 utenti autorizzati.
**Accettazione:** il DJ avvia/pausa/salta e gli ascoltatori seguono entro ~1 s; gli avatar ballano a ritmo.

### Fase 5 — Automazioni e messa online
- Guida MacroDroid/Tasker per ogni amico: Wi-Fi di casa, sonno, lavoro, ecc. → webhook. Meteo da Open-Meteo.
- Pannello diagnostica (realtime, ultimo webhook, token Spotify).
- Docker + Caddy (HTTPS automatico) su VPS (Contabo o Hetzner), con backup giornaliero del database.
- Guida per sostituire/aggiungere modelli 3D (convenzione nomi, script `gltf-transform`).
**Accettazione:** app online in HTTPS, installabile sul telefono, usata dai 5 amici.
