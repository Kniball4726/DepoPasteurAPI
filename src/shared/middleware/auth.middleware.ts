import { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../../modules/auth/token.service';
import { usersRepository } from '../../modules/users/users.repository';
import { AppError } from '../errors/AppError';

function extractBearerToken(authorizationHeader?: string): string {
  if (!authorizationHeader) {
    throw AppError.unauthorized('NO_TOKEN_PROVIDED', 'Token de autenticación requerido.');
  }

  const [scheme, token] = authorizationHeader.trim().split(/\s+/);
  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized(
      'INVALID_AUTH_HEADER',
      'El header Authorization debe tener el formato: Bearer <token>.',
    );
  }

  return token;
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    const payload = verifyAccessToken(token);
    const user = await usersRepository.findActiveAuthById(payload.sub);

    if (!user) {
      throw AppError.unauthorized('UNAUTHORIZED', 'Usuario inactivo o no encontrado.');
    }

    if (!user.isActive) {
      throw AppError.unauthorized('ACCOUNT_SUSPENDED', 'La cuenta se encuentra suspendida.');
    }

    if (payload.tv !== user.tokenVersion) {
      throw AppError.unauthorized('TOKEN_REVOKED', 'La sesión fue revocada. Inicia sesión nuevamente.');
    }

    req.user = {
      id: user.id,
      username: user.username,
      email: user.email,
      dni: user.dni,
      role: user.role,
      isActive: user.isActive,
      imagen: user.imagen,
    };

    next();
  } catch (err) {
    next(err);
  }
}
