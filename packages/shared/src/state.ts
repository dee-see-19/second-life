import { z } from 'zod';
import { ActivitySchema, PresenceSchema, RoomIdSchema } from './house.js';
import { JamStateSchema, MusicStateSchema } from './music.js';

export const UserIdSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[a-z0-9_-]+$/, 'solo lettere minuscole, numeri, _ e -');
export type UserId = z.infer<typeof UserIdSchema>;

/** Stato pubblico di un amico, visibile a tutti gli altri nella casa. */
export const UserStateSchema = z.object({
  userId: UserIdSchema,
  displayName: z.string().min(1).max(40),
  presence: PresenceSchema,
  activity: ActivitySchema,
  room: RoomIdSchema,
  /** Musica che sta ascoltando (dal suo Spotify), se la condivide. */
  music: MusicStateSchema.nullable(),
  /** È connesso all'app in questo momento. */
  online: z.boolean(),
  updatedAt: z.number().int().nonnegative(),
});
export type UserState = z.infer<typeof UserStateSchema>;

export const WeatherConditionSchema = z.enum(['clear', 'cloudy', 'rain', 'storm', 'snow']);
export type WeatherCondition = z.infer<typeof WeatherConditionSchema>;

export const EnvironmentStateSchema = z.object({
  /** 0.0 = notte, 1.0 = pieno giorno. */
  daylight: z.number().min(0).max(1),
  weather: WeatherConditionSchema,
  temperatureC: z.number().nullable(),
});
export type EnvironmentState = z.infer<typeof EnvironmentStateSchema>;

/** Stato completo della casa inviato a ogni client alla connessione. */
export const HouseStateSchema = z.object({
  users: z.record(UserIdSchema, UserStateSchema),
  environment: EnvironmentStateSchema,
  jam: JamStateSchema,
  updatedAt: z.number().int().nonnegative(),
});
export type HouseState = z.infer<typeof HouseStateSchema>;

/**
 * Aggiornamento parziale inviato da un'automazione (es. MacroDroid) al webhook.
 * Se `room` manca, il server la deduce dall'attività.
 */
export const UserStatePatchSchema = z
  .object({
    presence: PresenceSchema,
    activity: ActivitySchema,
    room: RoomIdSchema,
    music: MusicStateSchema.nullable(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: 'il patch deve contenere almeno un campo',
  });
export type UserStatePatch = z.infer<typeof UserStatePatchSchema>;
