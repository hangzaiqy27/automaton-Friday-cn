import { z } from 'zod';

const EnvSchema = z.object({
  AUTOMATON_DB_PATH: z.string().default('./data/automaton.db'),
  AUTOMATON_PORT: z.coerce.number().int().min(1).max(65535).default(3180),
  AUTOMATON_DEBUG: z.coerce.boolean().default(false)
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(env = process.env): Env {
  return EnvSchema.parse(env);
}
