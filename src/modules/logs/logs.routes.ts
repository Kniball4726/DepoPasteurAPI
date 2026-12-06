import { Router } from 'express';
import { authMiddleware } from '../../shared/middleware/auth.middleware';
import { requireRole } from '../../shared/middleware/role.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { logsController } from './logs.controller';
import { listLogsQuerySchema } from './logs.schema';

export function createLogsRouter(): Router {
  const router = Router();

  router.get(
    '/',
    authMiddleware,
    requireRole(['admin']),
    validate({ query: listLogsQuerySchema }),
    logsController.list,
  );

  return router;
}
