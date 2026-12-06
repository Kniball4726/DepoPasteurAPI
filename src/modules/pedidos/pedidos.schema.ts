import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../shared/http/pagination';
import { PEDIDO_ESTADOS } from './pedido.state';

export const pedidoEstadoSchema = z.enum(PEDIDO_ESTADOS);

export const createPedidoBodySchema = z
  .object({
    nota_pedido: z.number().int().min(1),
    num_pedido: z.number().int().min(1),
    cliente: z.string().trim().min(1).max(150),
    bultos: z.number().int().min(1),
    logistica: z.string().trim().min(1).max(100),
    estado: pedidoEstadoSchema.default('pendiente'),
    nota: z.string().trim().max(500).optional(),
    archivo: objectIdSchema.optional(),
  })
  .strict();

export const updatePedidoBodySchema = z
  .object({
    nota_pedido: z.number().int().min(1).optional(),
    num_pedido: z.number().int().min(1).optional(),
    cliente: z.string().trim().min(1).max(150).optional(),
    bultos: z.number().int().min(1).optional(),
    logistica: z.string().trim().min(1).max(100).optional(),
    estado: pedidoEstadoSchema.optional(),
    nota: z.string().trim().max(500).nullable().optional(),
    archivo: objectIdSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Debe enviar al menos un campo para actualizar.',
  });

export const listPedidosQuerySchema = paginationQuerySchema.extend({
  estado: pedidoEstadoSchema.optional(),
  logistica: z.string().trim().min(1).optional(),
  cliente: z.string().trim().min(1).optional(),
  nota_pedido: z.coerce.number().int().min(1).optional(),
  num_pedido: z.coerce.number().int().min(1).optional(),
  sortBy: z.enum(['createdAt', 'nota_pedido', 'bultos', 'estado']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreatePedidoInput = z.infer<typeof createPedidoBodySchema>;
export type UpdatePedidoInput = z.infer<typeof updatePedidoBodySchema>;
export type ListPedidosQuery = z.infer<typeof listPedidosQuerySchema>;
