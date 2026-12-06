import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createLogsRouter } from './modules/logs/logs.routes';
import { pedidosRepository } from './modules/pedidos/pedidos.repository';
import { createPedidosRouter } from './modules/pedidos/pedidos.routes';
import { resolveUploadDir } from './modules/storages/providers/local.provider';
import { StorageProvider } from './modules/storages/providers/storage.provider';
import { createStoragesRouter } from './modules/storages/storages.routes';
import { createUsersRouter } from './modules/users/users.routes';
import { env } from './shared/config/env';
import { createDocsRouter } from './shared/docs/openapi';
import { createHealthRouter, ReadinessChecker } from './shared/health/health.routes';
import { logger } from './shared/logger/logger';
import { errorMiddleware, notFoundMiddleware } from './shared/middleware/error.middleware';
import { requestIdMiddleware } from './shared/middleware/requestId.middleware';

export interface CreateAppOptions {
  enableDocs?: boolean;
  storageProvider?: StorageProvider;
  checkDbReady?: ReadinessChecker;
}

function buildCorsOptions(): cors.CorsOptions {
  if (env.CORS_ORIGINS === '*') {
    return { origin: true };
  }

  const allowedOrigins = env.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return { origin: allowedOrigins };
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req) => (req as express.Request).requestId ?? '',
      }),
    );
  }

  if (env.STORAGE_PROVIDER === 'local' && env.STORAGE_PUBLIC_STATIC) {
    app.use('/uploads', express.static(resolveUploadDir()));
  }

  app.use(createHealthRouter(options.checkDbReady));

  if (options.enableDocs ?? env.ENABLE_DOCS) {
    app.use('/api/docs', createDocsRouter());
  }

  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/users', createUsersRouter());
  app.use('/api/v1/pedidos', createPedidosRouter());
  app.use(
    '/api/v1/storages',
    createStoragesRouter(
      (storageId) => pedidosRepository.existsActiveByArchivo(storageId),
      options.storageProvider,
    ),
  );
  app.use('/api/v1/logs', createLogsRouter());

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
