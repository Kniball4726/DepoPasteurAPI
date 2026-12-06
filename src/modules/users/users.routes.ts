import { Router } from 'express';
import { idParamsSchema } from '../../shared/http/pagination';
import { authMiddleware } from '../../shared/middleware/auth.middleware';
import { requireRole } from '../../shared/middleware/role.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { usersController } from './users.controller';
import {
  adminUpdateUserBodySchema,
  changePasswordBodySchema,
  createUserBodySchema,
  listUsersQuerySchema,
  updateMyProfileBodySchema,
  updateUserRoleBodySchema,
  updateUserStatusBodySchema,
} from './users.schema';

export function createUsersRouter(): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get('/me', usersController.getMe);
  router.patch('/me', validate({ body: updateMyProfileBodySchema }), usersController.updateMe);
  router.patch(
    '/me/password',
    validate({ body: changePasswordBodySchema }),
    usersController.changeMyPassword,
  );

  router.post(
    '/',
    requireRole(['admin']),
    validate({ body: createUserBodySchema }),
    usersController.create,
  );
  router.get(
    '/',
    requireRole(['admin']),
    validate({ query: listUsersQuerySchema }),
    usersController.list,
  );
  router.get(
    '/:id',
    requireRole(['admin']),
    validate({ params: idParamsSchema }),
    usersController.getById,
  );
  router.patch(
    '/:id',
    requireRole(['admin']),
    validate({ params: idParamsSchema, body: adminUpdateUserBodySchema }),
    usersController.updateById,
  );
  router.patch(
    '/:id/role',
    requireRole(['admin']),
    validate({ params: idParamsSchema, body: updateUserRoleBodySchema }),
    usersController.updateRole,
  );
  router.patch(
    '/:id/status',
    requireRole(['admin']),
    validate({ params: idParamsSchema, body: updateUserStatusBodySchema }),
    usersController.updateStatus,
  );
  router.post(
    '/:id/revoke-sessions',
    requireRole(['admin']),
    validate({ params: idParamsSchema }),
    usersController.revokeSessions,
  );
  router.delete(
    '/:id',
    requireRole(['admin']),
    validate({ params: idParamsSchema }),
    usersController.deleteById,
  );

  return router;
}
