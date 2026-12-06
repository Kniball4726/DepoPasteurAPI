import { NextFunction, Request, Response } from 'express';
import { sendCreated, sendPaginated, sendSuccess } from '../../shared/http/responses';
import { profileService } from './profile.service';
import { sessionsService } from './sessions.service';
import {
  AdminUpdateUserInput,
  ChangePasswordInput,
  CreateUserInput,
  ListUsersQuery,
  UpdateMyProfileInput,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from './users.schema';
import { usersService } from './users.service';

export const usersController = {
  async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await usersService.getById(req.user!.id);
      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  },

  async updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.validated?.body as UpdateMyProfileInput;
      const user = await profileService.updateMyProfile(req.user!, body);
      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  },

  async changeMyPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.validated?.body as ChangePasswordInput;
      await profileService.changeMyPassword(req.user!, body);
      sendSuccess(res, { updated: true });
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.validated?.body as CreateUserInput;
      const user = await usersService.create(body, req.user!);
      sendCreated(res, user);
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validated?.query as ListUsersQuery;
      const { items, meta } = await usersService.list(query);
      sendPaginated(res, items, meta);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const user = await usersService.getById(id);
      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  },

  async updateById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const body = req.validated?.body as AdminUpdateUserInput;
      const user = await usersService.adminUpdate(id, body, req.user!);
      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  },

  async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const { role } = req.validated?.body as UpdateUserRoleInput;
      const user = await usersService.updateRole(id, role, req.user!);
      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const { isActive } = req.validated?.body as UpdateUserStatusInput;
      const user = await sessionsService.updateStatus(id, isActive, req.user!);
      sendSuccess(res, user);
    } catch (err) {
      next(err);
    }
  },

  async revokeSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const result = await sessionsService.revokeUserSessions(id, req.user!);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },

  async deleteById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validated?.params as { id: string };
      const result = await usersService.deleteById(id, req.user!);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },
};
