import { z } from 'zod';

/**
 * Stanze della casa. Ogni stanza ha un tema legato a un'attività.
 * Aggiungere una stanza qui la rende disponibile a server, web e webhook.
 */
export const ROOM_IDS = ['living_room', 'bedroom', 'bathroom', 'office', 'kitchen'] as const;
export const RoomIdSchema = z.enum(ROOM_IDS);
export type RoomId = z.infer<typeof RoomIdSchema>;

export const ROOM_LABELS: Readonly<Record<RoomId, string>> = {
  living_room: 'Soggiorno',
  bedroom: 'Camera da letto',
  bathroom: 'Bagno',
  office: 'Ufficio',
  kitchen: 'Cucina',
};

/** Fuori casa = l'avatar non è visibile nella casa (o compare "in giro"). */
export const PresenceSchema = z.enum(['home', 'away']);
export type Presence = z.infer<typeof PresenceSchema>;

export const ACTIVITIES = [
  'idle',
  'relaxing',
  'working',
  'sleeping',
  'bathroom',
  'eating',
  'listening_music',
] as const;
export const ActivitySchema = z.enum(ACTIVITIES);
export type Activity = z.infer<typeof ActivitySchema>;

/** Stanza in cui l'avatar va automaticamente per ogni attività. */
export const ACTIVITY_ROOM: Readonly<Record<Activity, RoomId>> = {
  idle: 'living_room',
  relaxing: 'living_room',
  listening_music: 'living_room',
  working: 'office',
  sleeping: 'bedroom',
  bathroom: 'bathroom',
  eating: 'kitchen',
};

export const ACTIVITY_LABELS: Readonly<Record<Activity, string>> = {
  idle: 'Libero',
  relaxing: 'Relax',
  working: 'Al lavoro',
  sleeping: 'Dorme',
  bathroom: 'In bagno',
  eating: 'Mangia',
  listening_music: 'Ascolta musica',
};

export function roomForActivity(activity: Activity): RoomId {
  return ACTIVITY_ROOM[activity];
}
