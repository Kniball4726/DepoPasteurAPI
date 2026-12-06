import { Types } from 'mongoose';
import { PedidoModel } from './pedido.model';
import { PedidoEstado } from './pedido.state';
import { buildPedidosFilter, PedidoDto, toPedidoDto } from './pedidos.mapper';
import { ListPedidosQuery } from './pedidos.schema';

export type { PedidoDto } from './pedidos.mapper';

export interface CreatePedidoRecord {
  nota_pedido: number;
  num_pedido: number;
  cliente: string;
  bultos: number;
  logistica: string;
  estado: PedidoEstado;
  createdBy: string;
  nota?: string | null;
  archivo?: string | null;
}

export interface UpdatePedidoRecord {
  nota_pedido?: number;
  num_pedido?: number;
  cliente?: string;
  bultos?: number;
  logistica?: string;
  estado?: PedidoEstado;
  updatedBy: string;
  nota?: string | null;
  archivo?: string | null;
}

export const pedidosRepository = {
  async create(input: CreatePedidoRecord): Promise<PedidoDto> {
    const doc = await PedidoModel.create({
      nota_pedido: input.nota_pedido,
      num_pedido: input.num_pedido,
      cliente: input.cliente,
      bultos: input.bultos,
      logistica: input.logistica,
      estado: input.estado,
      createdBy: new Types.ObjectId(input.createdBy),
      nota: input.nota ?? null,
      archivo: input.archivo ? new Types.ObjectId(input.archivo) : null,
    });
    return toPedidoDto(doc);
  },

  async findActiveById(id: string): Promise<PedidoDto | null> {
    const doc = await PedidoModel.findOne({ _id: id, deletedAt: null });
    return doc ? toPedidoDto(doc) : null;
  },

  async existsActiveByNotaPedido(notaPedido: number, excludeId?: string): Promise<boolean> {
    const query: Record<string, unknown> = { nota_pedido: notaPedido, deletedAt: null };
    if (excludeId) query._id = { $ne: excludeId };
    return Boolean(await PedidoModel.exists(query));
  },

  async existsActiveByArchivo(storageId: string): Promise<boolean> {
    const found = await PedidoModel.exists({
      archivo: new Types.ObjectId(storageId),
      deletedAt: null,
    });
    return Boolean(found);
  },

  async findPaginated(query: ListPedidosQuery): Promise<{ items: PedidoDto[]; total: number }> {
    const filter = buildPedidosFilter(query);
    const sortDir = query.sortOrder === 'asc' ? 1 : -1;
    const skip = (query.page - 1) * query.limit;

    const [docs, total] = await Promise.all([
      PedidoModel.find(filter)
        .sort({ [query.sortBy]: sortDir })
        .skip(skip)
        .limit(query.limit),
      PedidoModel.countDocuments(filter),
    ]);

    return { items: docs.map(toPedidoDto), total };
  },

  async updateActiveById(id: string, input: UpdatePedidoRecord): Promise<PedidoDto | null> {
    const { updatedBy, archivo, ...fields } = input;
    const updateDoc: Record<string, unknown> = {
      ...fields,
      updatedBy: new Types.ObjectId(updatedBy),
    };
    if (archivo !== undefined) {
      updateDoc.archivo = archivo ? new Types.ObjectId(archivo) : null;
    }

    const doc = await PedidoModel.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $set: updateDoc },
      { new: true, runValidators: true },
    );
    return doc ? toPedidoDto(doc) : null;
  },

  async softDeleteById(id: string, deletedBy: string): Promise<boolean> {
    const result = await PedidoModel.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $set: { deletedAt: new Date(), updatedBy: new Types.ObjectId(deletedBy) } },
      { new: true },
    );
    return Boolean(result);
  },
};
