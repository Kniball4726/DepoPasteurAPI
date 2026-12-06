import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../shared/http/pagination';

export const listLogsQuerySchema = paginationQuerySchema.extend({
  module: z.enum(['auth', 'users', 'pedidos', 'storages']).optional(),
  action: z.string().trim().min(1).optional(),
  userId: objectIdSchema.optional(),
});

export type ListLogsQuery = z.infer<typeof listLogsQuerySchema>;
