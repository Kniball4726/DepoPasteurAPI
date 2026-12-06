import { NextFunction, Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../shared/http/responses';
import { StoragesService } from './storages.service';

function sanitizeHeaderFilename(name: string): string {
  return name.replace(/["\\\r\n]/g, '_');
}

export function createStoragesController(service: StoragesService) {
  return {
    async upload(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const item = await service.upload(req.file, req.user!);
        sendCreated(res, item);
      } catch (err) {
        next(err);
      }
    },

    async list(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { page, limit } = req.validated?.query as { page: number; limit: number };
        const { items, meta } = await service.list(page, limit);
        sendPaginated(res, items, meta);
      } catch (err) {
        next(err);
      }
    },

    async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = req.validated?.params as { id: string };
        const item = await service.getById(id);
        sendSuccess(res, item);
      } catch (err) {
        next(err);
      }
    },

    async download(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = req.validated?.params as { id: string };
        const file = await service.download(id);
        res.setHeader('Content-Type', file.mimeType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
          'Content-Disposition',
          `inline; filename="${sanitizeHeaderFilename(file.originalName)}"`,
        );
        file.stream.on('error', next);
        file.stream.pipe(res);
      } catch (err) {
        next(err);
      }
    },

    async getAccessUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = req.validated?.params as { id: string };
        const result = await service.getAccessUrl(id);
        sendSuccess(res, result);
      } catch (err) {
        next(err);
      }
    },

    async deleteById(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = req.validated?.params as { id: string };
        const result = await service.deleteById(id, req.user!);
        sendSuccess(res, result);
      } catch (err) {
        next(err);
      }
    },
  };
}
