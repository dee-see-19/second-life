/** Carica le variabili da `.env` (se esiste) nella cartella da cui parte il server. */
export function loadDotEnv(): void {
  try {
    process.loadEnvFile();
  } catch {
    // Nessun file .env: si usano le variabili d'ambiente già presenti.
  }
}
