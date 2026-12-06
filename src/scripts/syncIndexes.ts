import { LogModel } from '../modules/logs/log.model';
import { PedidoModel } from '../modules/pedidos/pedido.model';
import { StorageModel } from '../modules/storages/storage.model';
import { UserModel } from '../modules/users/user.model';
import { env } from '../shared/config/env';
import { connectDatabase, disconnectDatabase } from '../shared/database/mongo';

const MODELS = [
  { name: 'User', model: UserModel },
  { name: 'Pedido', model: PedidoModel },
  { name: 'Storage', model: StorageModel },
  { name: 'Log', model: LogModel },
];

async function syncAllIndexes(): Promise<void> {
  await connectDatabase(env.DB_URI_MONGO);
  try {
    for (const entry of MODELS) {
      const dropped = await entry.model.syncIndexes();
      console.log(
        `[db:sync-indexes] ${entry.name}: sincronizado (índices removidos: ${dropped.length})`,
      );
    }
  } finally {
    await disconnectDatabase();
  }
}

syncAllIndexes().catch((err: unknown) => {
  console.error('[db:sync-indexes] Error al sincronizar índices:', err);
  process.exit(1);
});
