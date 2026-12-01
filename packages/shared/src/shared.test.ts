import { describe, expect, it } from 'vitest';
import {
  FALLBACK_BPM,
  UserStatePatchSchema,
  UserStateSchema,
  danceStyleForBpm,
  estimateProgressMs,
  roomForActivity,
  type MusicState,
} from './index.js';

const music: MusicState = {
  isPlaying: true,
  trackId: 'abc',
  spotifyUri: 'spotify:track:abc',
  title: 'Brano',
  artist: 'Artista',
  albumArtUrl: null,
  progressMs: 10_000,
  durationMs: 200_000,
  bpm: FALLBACK_BPM,
  bpmSource: 'fallback',
  updatedAt: 1_000,
};

describe('stanze', () => {
  it('manda ogni attività nella stanza a tema', () => {
    expect(roomForActivity('sleeping')).toBe('bedroom');
    expect(roomForActivity('bathroom')).toBe('bathroom');
    expect(roomForActivity('working')).toBe('office');
    expect(roomForActivity('idle')).toBe('living_room');
  });
});

describe('musica', () => {
  it('compensa la latenza quando il brano suona', () => {
    expect(estimateProgressMs(music, 3_500)).toBe(12_500);
  });

  it('non avanza quando il brano è in pausa', () => {
    expect(estimateProgressMs({ ...music, isPlaying: false }, 99_000)).toBe(10_000);
  });

  it('non supera la durata del brano', () => {
    expect(estimateProgressMs(music, 10_000_000)).toBe(200_000);
  });

  it('sceglie lo stile di ballo dai BPM', () => {
    expect(danceStyleForBpm(80)).toBe('dance_slow');
    expect(danceStyleForBpm(118)).toBe('dance_groove');
    expect(danceStyleForBpm(140)).toBe('dance_energetic');
  });
});

describe('validazione', () => {
  it('accetta uno stato utente valido', () => {
    const result = UserStateSchema.safeParse({
      userId: 'marco',
      displayName: 'Marco',
      presence: 'home',
      activity: 'working',
      room: 'office',
      music: null,
      online: true,
      updatedAt: 0,
    });
    expect(result.success).toBe(true);
  });

  it('rifiuta un patch vuoto o con attività sconosciuta', () => {
    expect(UserStatePatchSchema.safeParse({}).success).toBe(false);
    expect(UserStatePatchSchema.safeParse({ activity: 'volare' }).success).toBe(false);
    expect(UserStatePatchSchema.safeParse({ activity: 'sleeping' }).success).toBe(true);
  });
});
