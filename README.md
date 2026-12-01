# Second Life 🏠

Una casa virtuale 3D, privata, dove io e i miei amici (max 5) vediamo in tempo reale cosa sta facendo ognuno: chi dorme va in camera, chi lavora in ufficio, chi è in bagno… in bagno. E si può ascoltare insieme la musica con una "jam" virtuale.

## Come si usa (per chi non programma)

Non serve fare niente sul computer: il codice lo scrive Claude, fase per fase.

- **Ogni fase** è salvata su GitHub come punto di ripristino (`fase-0`, `fase-1`, …), visibile nell'elenco dei *branch* del repository.
- **Se qualcosa si rompe**, basta chiedere a Claude di "tornare alla fase X".
- **Ogni salvataggio viene controllato** in automatico da GitHub: nella scheda *Actions* del repository un segno verde ✓ vuol dire che tutto funziona, una ✗ rossa che c'è un problema da sistemare.
- Lo stato del lavoro è sempre scritto in [`PROGRESS.md`](PROGRESS.md).

## Per chi sviluppa

Requisiti: Node 22+, pnpm 10.

```bash
pnpm install
pnpm dev        # server su :3001, web su :5173 (raggiungibile dal telefono in Wi-Fi)
pnpm check      # lint + tipi + test + build
```

Struttura:

```
packages/shared   contratto dati (schemi Zod + tipi) usato da tutti
apps/server       Fastify + realtime (Socket.IO) + SQLite
apps/web          PWA React + Three.js (React Three Fiber)
```

Specifica completa: [`PROJECT_SPEC.md`](PROJECT_SPEC.md).
