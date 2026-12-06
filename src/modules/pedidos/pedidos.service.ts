import { AppError } from '../../shared/errors/AppError';
import { buildPaginationMeta, PaginationMeta } from '../../shared/http/pagination';
import { AuthenticatedUser } from '../../shared/types/express';
import { logsService } from '../logs/logs.service';
import { storagesRepository } from '../storages/storages.repository';
import { assertPedidoEstadoTransition } from './pedido.state';
import { PedidoDto, pedidosRepository } from './pedidos.repository';
import { CreatePedidoInput, ListPedidosQuery, UpdatePedidoInput } from './pedidos.schema';

async function ensureUniqueNotaPedido(notaPedido: number, excludeId?: string): Promise<void> {
  const exists = await pedidosRepository.existsActiveByNotaPedido(notaPedido, excludeId);
  if (exists) {
    throw AppError.conflict(
      'PEDIDO_DUPLICADO',
      `Ya existe un pedido activo con nota_pedido ${notaPedido}.`,
    );
  }
}

async function ensureStorageExists(storageId?: string | null): Promise<void> {
  if (!storageId) return;
  const storage = await storagesRepository.findActiveById(storageId);
  if (!storage) {
    throw AppError.notFound('STORAGE_NOT_FOUND', 'El archivo adjunto especificado no existe.');
  }
}

export const pedidosService = {
  async create(input: CreatePedidoInput, actor: AuthenticatedUser): Promise<PedidoDto> {
    await ensureUniqueNotaPedido(input.nota_pedido);
    await ensureStorageExists(input.archivo);

    const pedido = await pedidosRepository.create({
      ...input,
      createdBy: actor.id,
    });

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'PEDIDO_CREATED',
      module: 'pedidos',
      resourceId: pedido.id,
      metadata: { nota_pedido: pedido.nota_pedido, estado: pedido.estado },
    });

    return pedido;
  },

  async list(query: ListPedidosQuery): Promise<{ items: PedidoDto[]; meta: PaginationMeta }> {
    const { items, total } = await pedidosRepository.findPaginated(query);
    return {
      items,
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<PedidoDto> {
    const pedido = await pedidosRepository.findActiveById(id);
    if (!pedido) {
      throw AppError.notFound('PEDIDO_NOT_FOUND', 'Pedido no encontrado.');
    }
    return pedido;
  },

  async update(
    id: string,
    input: UpdatePedidoInput,
    actor: AuthenticatedUser,
  ): Promise<PedidoDto> {
    const existing = await this.getById(id);

    if (input.estado !== undefined) {
      assertPedidoEstadoTransition(existing.estado, input.estado);
    }
    if (input.nota_pedido !== undefined && input.nota_pedido !== existing.nota_pedido) {
      await ensureUniqueNotaPedido(input.nota_pedido, id);
    }
    if (input.archivo !== undefined) {
      await ensureStorageExists(input.archivo);
    }

    const updated = await pedidosRepository.updateActiveById(id, {
      ...input,
      updatedBy: actor.id,
    });
    if (!updated) {
      throw AppError.notFound('PEDIDO_NOT_FOUND', 'Pedido no encontrado.');
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'PEDIDO_UPDATED',
      module: 'pedidos',
      resourceId: id,
      metadata: {
        previousEstado: existing.estado,
        newEstado: updated.estado,
      },
    });

    return updated;
  },

  async deleteById(id: string, actor: AuthenticatedUser): Promise<{ id: string; deleted: true }> {
    const deleted = await pedidosRepository.softDeleteById(id, actor.id);
    if (!deleted) {
      throw AppError.notFound('PEDIDO_NOT_FOUND', 'Pedido no encontrado.');
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'PEDIDO_DELETED',
      module: 'pedidos',
      resourceId: id,
    });

    return { id, deleted: true };
  },
};
