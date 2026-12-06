import { z } from 'zod';

export const loginBodySchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8),
  })
  .strict();

export type LoginInput = z.infer<typeof loginBodySchema>;
