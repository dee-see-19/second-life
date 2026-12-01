import { describe, expect, it } from 'vitest';
import { FALLBACK_BPM, type MusicState, type UserState } from '@app/shared';
import { reduceUserState, splitActivityPatch } from './house-rules.js';

const base: UserState = {
  userId: 'marco',
  displayName: 'Marco',
  presence: 'home',
  activity: 'idle',
  room: 'living_room',
  music: null,
  online: true,
  updatedAt: 0,
};

const playing: MusicState = {
  isPlaying: true,
  trackId: 't1',
  spotifyUri: null,
  title: 'Brano',
  artist: null,
  albumArtUrl: null,
  progressMs: 0,
  durationMs: 180_000,
  bpm: FALLBACK_BPM,
  bpmSource: 'fallback',
  updatedAt: 0,
};

describe('regole di transizione', () => {
  it("sposta l'avatar nella stanza dell'attività", () => {
    const next = reduceUserState(base, { activity: 'sleeping' }, 10);
    expect(next).toMatchObject({ activity: 'sleeping', room: 'bedroom', updatedAt: 10 });
  });

  it('rispetta una stanza indicata esplicitamente', () => {
    const next = reduceUserState(base, { activity: 'working', room: 'kitchen' }, 10);
    expect(next.room).toBe('kitchen');
  });

  it('chi dorme non viene svegliato dalla musica', () => {
    const sleeping = { ...base, activity: 'sleeping' as const, room: 'bedroom' as const };
    const next = reduceUserState(sleeping, { activity: 'listening_music', music: playing }, 10);
    expect(next.activity).toBe('sleeping');
    expect(next.room).toBe('bedroom');
    expect(next.music).toEqual(playing);
  });

  it('la musica trasforma "libero" in "ascolta musica" e viceversa', () => {
    const listening = reduceUserState(base, { music: playing }, 10);
    expect(listening.activity).toBe('listening_music');
    const stopped = reduceUserState(listening, { music: { ...playing, isPlaying: false } }, 20);
    expect(stopped.activity).toBe('idle');
  });

  it('la musica non interrompe il lavoro', () => {
    const working = { ...base, activity: 'working' as const, room: 'office' as const };
    expect(reduceUserState(working, { music: playing }, 10).activity).toBe('working');
  });

  it('chi rientra a casa torna libero in soggiorno', () => {
    const away = { ...base, presence: 'away' as const, activity: 'working' as const, room: 'office' as const };
    expect(reduceUserState(away, { presence: 'home' }, 10)).toMatchObject({
      presence: 'home',
      activity: 'idle',
      room: 'living_room',
    });
  });

  it('non cambia il timestamp se non cambia nulla', () => {
    expect(reduceUserState(base, { activity: 'idle' }, 99).updatedAt).toBe(0);
  });

  it('separa attività/stanza dal resto del patch', () => {
    expect(splitActivityPatch({ activity: 'working', presence: 'home' })).toEqual({
      activityPart: { activity: 'working' },
      rest: { presence: 'home' },
    });
    expect(splitActivityPatch({ presence: 'away' }).activityPart).toBeNull();
  });
});
