import mongoose from 'mongoose';
import { env } from '../config/env';
import { logger } from '../logger/logger';

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, {
    autoIndex: env.NODE_ENV !== 'production',
  });
  logger.info({ autoIndex: env.NODE_ENV !== 'production' }, 'Conectado con éxito a MongoDB');
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Conexión a MongoDB cerrada correctamente');
  }
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}
