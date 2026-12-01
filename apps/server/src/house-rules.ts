import { roomForActivity, type Activity, type UserState, type UserStatePatch } from '@app/shared';

/** Attività "di sottofondo": la musica può sostituirle automaticamente. */
const MUSIC_REPLACEABLE: ReadonlySet<Activity> = new Set(['idle', 'relaxing']);

/**
 * Regole di transizione dello stato di un amico (pure, senza effetti collaterali):
 * - chi dorme non viene "svegliato" da eventi rumorosi (es. musica partita da sola);
 * - se parte la musica mentre è libero/rilassato, passa a "ascolta musica" e viceversa;
 * - se manca la stanza, si deduce dall'attività;
 * - chi rientra a casa senza attività esplicita torna "libero" in soggiorno.
 */
export function reduceUserState(current: UserState, patch: UserStatePatch, now: number): UserState {
  const next: UserState = { ...current };

  if (patch.presence !== undefined) next.presence = patch.presence;
  if (patch.music !== undefined) next.music = patch.music;

  let activity: Activity | undefined = patch.activity;

  if (activity === 'listening_music' && current.activity === 'sleeping') {
    activity = undefined;
  }

  if (activity === undefined && patch.music !== undefined) {
    const playing = patch.music?.isPlaying === true;
    if (playing && MUSIC_REPLACEABLE.has(current.activity)) activity = 'listening_music';
    if (!playing && current.activity === 'listening_music') activity = 'idle';
  }

  if (activity === undefined && patch.presence === 'home' && current.presence === 'away') {
    activity = 'idle';
  }

  if (activity !== undefined && activity !== current.activity) {
    next.activity = activity;
    next.room = roomForActivity(activity);
  }

  if (patch.room !== undefined) next.room = patch.room;

  if (!sameUserState(current, next)) next.updatedAt = now;
  return next;
}

/** Confronta due stati ignorando il timestamp. */
export function sameUserState(a: UserState, b: UserState): boolean {
  const { updatedAt: _a, ...restA } = a;
  const { updatedAt: _b, ...restB } = b;
  return JSON.stringify(restA) === JSON.stringify(restB);
}

/** Separa la parte "attività/stanza" (soggetta ad anti-oscillazione) dal resto. */
export function splitActivityPatch(patch: UserStatePatch): {
  activityPart: UserStatePatch | null;
  rest: UserStatePatch | null;
} {
  const { activity, room, ...others } = patch;
  const activityPart: UserStatePatch = {};
  if (activity !== undefined) activityPart.activity = activity;
  if (room !== undefined) activityPart.room = room;
  return {
    activityPart: Object.keys(activityPart).length > 0 ? activityPart : null,
    rest: Object.keys(others).length > 0 ? others : null,
  };
}
