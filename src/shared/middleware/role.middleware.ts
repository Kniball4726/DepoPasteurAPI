import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { UserRole } from '../types/express';

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized('UNAUTHORIZED', 'Autenticación requerida.'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(AppError.forbidden('FORBIDDEN', 'No tienes permisos para acceder a este recurso.'));
      return;
    }

    next();
  };
}
