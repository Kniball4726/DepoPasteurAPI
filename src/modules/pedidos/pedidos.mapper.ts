import { PedidoDocument } from './pedido.model';
import { PedidoEstado } from './pedido.state';
import { ListPedidosQuery } from './pedidos.schema';

export interface PedidoDto {
  id: string;
  nota_pedido: number;
  num_pedido: number;
  cliente: string;
  bultos: number;
  logistica: string;
  estado: PedidoEstado;
  createdBy: string;
  updatedBy: string | null;
  nota: string | null;
  archivo: string | null;
  createdAt: string;
  updatedAt: string;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toPedidoDto(doc: PedidoDocument): PedidoDto {
  return {
    id: doc._id.toString(),
    nota_pedido: doc.nota_pedido,
    num_pedido: doc.num_pedido,
    cliente: doc.cliente,
    bultos: doc.bultos,
    logistica: doc.logistica,
    estado: doc.estado,
    createdBy: doc.createdBy.toString(),
    updatedBy: doc.updatedBy ? doc.updatedBy.toString() : null,
    nota: doc.nota ?? null,
    archivo: doc.archivo ? doc.archivo.toString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function buildPedidosFilter(query: ListPedidosQuery): Record<string, unknown> {
  const filter: Record<string, unknown> = { deletedAt: null };
  if (query.estado) filter.estado = query.estado;
  if (query.nota_pedido) filter.nota_pedido = query.nota_pedido;
  if (query.num_pedido) filter.num_pedido = query.num_pedido;
  if (query.cliente) filter.cliente = new RegExp(escapeRegex(query.cliente), 'i');
  if (query.logistica) filter.logistica = new RegExp(escapeRegex(query.logistica), 'i');
  return filter;
}
