import { createHash, randomBytes } from 'node:crypto';

/** Segreto casuale a 256 bit, sicuro da mettere in un link. */
export function generateSecret(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Nel database salviamo solo l'impronta (hash) dei segreti:
 * se qualcuno copiasse il file, non potrebbe usarli.
 */
export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex');
}
