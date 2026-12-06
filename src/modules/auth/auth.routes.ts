import { Router } from 'express';
import { authMiddleware } from '../../shared/middleware/auth.middleware';
import { loginRateLimiter } from '../../shared/middleware/rateLimit.middleware';
import { validate } from '../../shared/middleware/validate.middleware';
import { authController } from './auth.controller';
import { loginBodySchema } from './auth.schema';

export function createAuthRouter(): Router {
  const router = Router();

  router.post('/login', loginRateLimiter, validate({ body: loginBodySchema }), authController.login);
  router.post('/logout-all', authMiddleware, authController.logoutAll);

  return router;
}
