import { createServer } from './app.js';
import { loadConfig } from './config.js';
import { loadDotEnv } from './env.js';

loadDotEnv();
const config = loadConfig();
const { app, users } = createServer(config, { logger: true });

if (users.list().length === 0) {
  app.log.warn('Nessun utente registrato. Aggiungine uno con: pnpm --filter @app/server user add <id> "<Nome>"');
}

async function shutdown(signal: string): Promise<void> {
  app.log.info(`Ricevuto ${signal}, chiusura in corso…`);
  await app.close();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
