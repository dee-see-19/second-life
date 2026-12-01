import { z } from 'zod';

export const BpmSourceSchema = z.enum(['api', 'cache', 'fallback']);
export type BpmSource = z.infer<typeof BpmSourceSchema>;

/** Valore usato quando il BPM di un brano non è disponibile. */
export const FALLBACK_BPM = 115;

export const MusicStateSchema = z.object({
  isPlaying: z.boolean(),
  trackId: z.string().min(1).nullable(),
  spotifyUri: z.string().min(1).nullable(),
  title: z.string().nullable(),
  artist: z.string().nullable(),
  albumArtUrl: z.url().nullable(),
  progressMs: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
  /** Usato per scalare la velocità dell'animazione di ballo. */
  bpm: z.number().positive().max(300).nullable(),
  bpmSource: BpmSourceSchema,
  /** Timestamp UTC (ms) della lettura di progressMs, per compensare la latenza. */
  updatedAt: z.number().int().nonnegative(),
});
export type MusicState = z.infer<typeof MusicStateSchema>;

/**
 * Jam: un utente "DJ" riproduce, gli altri che si uniscono ascoltano
 * lo stesso brano nello stesso punto sul proprio dispositivo virtuale.
 */
export const JamStateSchema = z.object({
  active: z.boolean(),
  djUserId: z.string().min(1).nullable(),
  listenerUserIds: z.array(z.string().min(1)),
  music: MusicStateSchema.nullable(),
});
export type JamState = z.infer<typeof JamStateSchema>;

/** Posizione attuale stimata del brano, compensando il tempo trascorso. */
export function estimateProgressMs(music: MusicState, now: number = Date.now()): number {
  if (!music.isPlaying) return music.progressMs;
  const elapsed = Math.max(0, now - music.updatedAt);
  return Math.min(music.durationMs, music.progressMs + elapsed);
}

export type DanceStyle = 'dance_slow' | 'dance_groove' | 'dance_energetic';

/** Fascia di ballo in base ai BPM: <95 lento, 95–125 medio, >125 energico. */
export function danceStyleForBpm(bpm: number): DanceStyle {
  if (bpm < 95) return 'dance_slow';
  if (bpm <= 125) return 'dance_groove';
  return 'dance_energetic';
}
