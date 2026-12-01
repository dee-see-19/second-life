/**
 * Gestione degli amici da riga di comando.
 *
 *   pnpm --filter @app/server user list
 *   pnpm --filter @app/server user add marco "Marco"
 *   pnpm --filter @app/server user reset marco
 *   pnpm --filter @app/server user remove marco
 *
 * Le chiavi vengono mostrate UNA SOLA VOLTA: nel database resta solo la loro impronta.
 */
import { loadConfig } from '../config.js';
import { openDatabase } from '../db.js';
import { loadDotEnv } from '../env.js';
import { UserRepository, type NewUserCredentials } from '../users.js';

function printCredentials({ user, accessKey, webhookToken }: NewUserCredentials): void {
  const baseUrl = process.env.PUBLIC_URL ?? 'http://<indirizzo-del-server>';
  console.log(`
Utente:        ${user.displayName} (${user.userId})
Link d'accesso (da mandare all'amico):
  ${baseUrl}/#login=${accessKey}
Token webhook (per le automazioni del suo telefono):
  ${webhookToken}

Conserva queste informazioni: non verranno mostrate di nuovo.`);
}

function main(argv: readonly string[]): number {
  loadDotEnv();
  const [command, userId, ...nameParts] = argv;
  const db = openDatabase(loadConfig().dbPath);
  const users = new UserRepository(db);
  try {
    switch (command) {
      case 'list': {
        const all = users.list();
        if (all.length === 0) console.log('Nessun utente registrato.');
        for (const user of all) console.log(`- ${user.userId}: ${user.displayName}`);
        return 0;
      }
      case 'add': {
        if (!userId || nameParts.length === 0) throw new Error('Uso: user add <id> "<Nome>"');
        printCredentials(users.create(userId, nameParts.join(' ')));
        return 0;
      }
      case 'reset': {
        if (!userId) throw new Error('Uso: user reset <id>');
        printCredentials(users.resetCredentials(userId));
        return 0;
      }
      case 'remove': {
        if (!userId) throw new Error('Uso: user remove <id>');
        console.log(users.remove(userId) ? `Utente ${userId} rimosso.` : `Utente ${userId} non trovato.`);
        return 0;
      }
      default:
        console.log('Comandi: list | add <id> "<Nome>" | reset <id> | remove <id>');
        return command === undefined ? 0 : 1;
    }
  } catch (error) {
    console.error(`Errore: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  } finally {
    db.close();
  }
}

process.exitCode = main(process.argv.slice(2));
