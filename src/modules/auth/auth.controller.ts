import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../shared/http/responses';
import { sessionsService } from '../users/sessions.service';
import { LoginInput } from './auth.schema';
import { authService } from './auth.service';

export const authController = {
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.validated?.body as LoginInput;
      const result = await authService.login(body);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async logoutAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await sessionsService.logoutAll(req.user!);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },
};
