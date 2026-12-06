import { NextFunction, Request, Response } from 'express';
import { sendPaginated } from '../../shared/http/responses';
import { ListLogsQuery } from './logs.schema';
import { logsService } from './logs.service';

export const logsController = {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validated?.query as ListLogsQuery;
      const { items, meta } = await logsService.list(query);
      sendPaginated(res, items, meta);
    } catch (err) {
      next(err);
    }
  },
};
