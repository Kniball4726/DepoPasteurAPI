import { Server } from 'node:http';
import { createApp } from './app';
import { env } from './shared/config/env';
import { connectDatabase, disconnectDatabase } from './shared/database/mongo';
import { logger } from './shared/logger/logger';
import { initSentry } from './shared/observability/sentry';

async function startServer(): Promise<void> {
  initSentry();
  await connectDatabase(env.DB_URI_MONGO);

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        env: env.NODE_ENV,
        storageProvider: env.STORAGE_PROVIDER,
        docsEnabled: env.ENABLE_DOCS,
      },
      'DepoPasteurAPI iniciada',
    );
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Recibida señal de cierre, deteniendo servidor...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err: unknown) => {
  logger.fatal({ err }, 'Error fatal al iniciar la aplicación');
  process.exit(1);
});
