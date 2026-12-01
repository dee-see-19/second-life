# Istruzioni per Claude

- Il proprietario **non è un programmatore**: spiegagli tutto in italiano semplice, senza gergo.
- Segui `PROJECT_SPEC.md`. Lavora **una fase alla volta**; alla fine di ogni fase aggiorna `PROGRESS.md`, fai commit su `main`, salva il punto di ripristino come branch `fase-N` (i tag vengono rifiutati dal proxy della sessione), e aspetta il suo ok prima della fase successiva.
- TypeScript `strict`, niente `any`. Tutti i tipi condivisi stanno in `packages/shared` (schemi Zod).
- Prima di dichiarare una fase finita, `pnpm check` deve passare (localmente o nella CI di GitHub Actions).
- Mobile prima di tutto: `dpr={[1, 1.5]}`, niente effetti di post-processing pesanti, `dispose` delle risorse WebGL.
- Mai segreti nel repository: usare `.env` (ignorato da git) e documentare le variabili in `.env.example`.
