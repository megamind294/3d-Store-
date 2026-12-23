import {z} from 'zod';
import type {Credentials} from './types';

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(128),
}).strict();

export function parseCredentials(value: unknown): Credentials {
  return credentialsSchema.parse(value);
}
