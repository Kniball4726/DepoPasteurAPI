import { describe, expect, it } from 'vitest';
import {
  assertPedidoEstadoTransition,
  canTransitionPedidoEstado,
} from '../../src/modules/pedidos/pedido.state';
import { AppError } from '../../src/shared/errors/AppError';

describe('Pedido state machine', () => {
  it('allows valid forward and cancellation transitions', () => {
    expect(canTransitionPedidoEstado('pendiente', 'en_preparacion')).toBe(true);
    expect(canTransitionPedidoEstado('pendiente', 'despachado')).toBe(true);
    expect(canTransitionPedidoEstado('pendiente', 'cancelado')).toBe(true);
    expect(canTransitionPedidoEstado('en_preparacion', 'despachado')).toBe(true);
    expect(canTransitionPedidoEstado('despachado', 'entregado')).toBe(true);
    expect(canTransitionPedidoEstado('despachado', 'cancelado')).toBe(true);
    expect(canTransitionPedidoEstado('pendiente', 'pendiente')).toBe(true);
  });

  it('rejects transitions from terminal states and skipping to entregado', () => {
    expect(canTransitionPedidoEstado('pendiente', 'entregado')).toBe(false);
    expect(canTransitionPedidoEstado('entregado', 'cancelado')).toBe(false);
    expect(canTransitionPedidoEstado('cancelado', 'pendiente')).toBe(false);
  });

  it('throws 422 AppError on invalid transition', () => {
    try {
      assertPedidoEstadoTransition('entregado', 'cancelado');
      expect.fail('Expected error to be thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      const appErr = err as AppError;
      expect(appErr.statusCode).toBe(422);
      expect(appErr.code).toBe('INVALID_STATE_TRANSITION');
    }
  });
});
