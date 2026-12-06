import { AppError } from '../../shared/errors/AppError';

export const PEDIDO_ESTADOS = [
  'pendiente',
  'en_preparacion',
  'despachado',
  'entregado',
  'cancelado',
] as const;

export type PedidoEstado = (typeof PEDIDO_ESTADOS)[number];

const ALLOWED_TRANSITIONS: Record<PedidoEstado, readonly PedidoEstado[]> = {
  pendiente: ['en_preparacion', 'despachado', 'cancelado'],
  en_preparacion: ['pendiente', 'despachado', 'cancelado'],
  despachado: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
};

export function canTransitionPedidoEstado(from: PedidoEstado, to: PedidoEstado): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertPedidoEstadoTransition(from: PedidoEstado, to: PedidoEstado): void {
  if (!canTransitionPedidoEstado(from, to)) {
    throw AppError.unprocessable(
      'INVALID_STATE_TRANSITION',
      `No se permite cambiar el estado de "${from}" a "${to}".`,
    );
  }
}
