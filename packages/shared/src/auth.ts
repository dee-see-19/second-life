import { z } from 'zod';

/**
 * Ogni amico ha una "chiave di accesso" personale (lunga e casuale):
 * aprire il link con la chiave lo fa entrare e lo ricorda sul telefono.
 */
export const LoginRequestSchema = z.object({
  key: z.string().min(20).max(200),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export interface ApiError {
  error: string;
  message: string;
}
