import { Router } from 'express';
import { idParamsSchema } from '../../shared/http/pagination';
import { authMiddleware } from '../../shared/middleware/auth.middleware';
import { requireRole } from '../../shared/middleware/role.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { pedidosController } from './pedidos.controller';
import {
  createPedidoBodySchema,
  listPedidosQuerySchema,
  updatePedidoBodySchema,
} from './pedidos.schema';

export function createPedidosRouter(): Router {
  const router = Router();

  router.use(authMiddleware);

  router.post(
    '/',
    requireRole(['operario', 'admin']),
    validate({ body: createPedidoBodySchema }),
    pedidosController.create,
  );
  router.get(
    '/',
    requireRole(['operario', 'admin']),
    validate({ query: listPedidosQuerySchema }),
    pedidosController.list,
  );
  router.get(
    '/:id',
    requireRole(['operario', 'admin']),
    validate({ params: idParamsSchema }),
    pedidosController.getById,
  );
  router.patch(
    '/:id',
    requireRole(['operario', 'admin']),
    validate({ params: idParamsSchema, body: updatePedidoBodySchema }),
    pedidosController.update,
  );
  router.delete(
    '/:id',
    requireRole(['admin']),
    validate({ params: idParamsSchema }),
    pedidosController.deleteById,
  );

  return router;
}
