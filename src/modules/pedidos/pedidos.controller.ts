import { NextFunction, Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../shared/http/responses';
import { CreatePedidoInput, ListPedidosQuery, UpdatePedidoInput } from './pedidos.schema';
import { pedidosService } from './pedidos.service';

export const pedidosController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.validated?.body as CreatePedidoInput;
      const pedido = await pedidosService.create(body, req.user!);
      sendCreated(res, pedido);
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validated?.query as ListPedidosQuery;
      const { items, meta } = await pedidosService.list(query);
      sendPaginated(res, items, meta);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const pedido = await pedidosService.getById(id);
      sendSuccess(res, pedido);
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const body = req.validated?.body as UpdatePedidoInput;
      const pedido = await pedidosService.update(id, body, req.user!);
      sendSuccess(res, pedido);
    } catch (err) {
      next(err);
    }
  },

  async deleteById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const result = await pedidosService.deleteById(id, req.user!);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },
};
