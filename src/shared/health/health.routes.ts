import { Router } from 'express';
import { isDatabaseReady } from '../database/mongo';
import { sendSuccess } from '../http/responses';

export type ReadinessChecker = () => boolean;

export function createHealthRouter(checkDbReady: ReadinessChecker = isDatabaseReady): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    sendSuccess(res, {
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/ready', (req, res) => {
    if (!checkDbReady()) {
      res.status(503).json({
        error: {
          code: 'DATABASE_NOT_READY',
          message: 'La base de datos no está disponible.',
          ...(req.requestId ? { requestId: req.requestId } : {}),
        },
      });
      return;
    }

    sendSuccess(res, {
      status: 'ready',
      database: 'connected',
    });
  });

  return router;
}
