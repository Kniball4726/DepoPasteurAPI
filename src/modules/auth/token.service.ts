import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/AppError';
import { UserRole } from '../../shared/types/express';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  tv: number;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.tv !== 'number' ||
      (decoded.role !== 'operario' && decoded.role !== 'admin')
    ) {
      throw AppError.unauthorized('INVALID_TOKEN', 'Token de acceso inválido.');
    }

    return {
      sub: decoded.sub,
      role: decoded.role,
      tv: decoded.tv,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof jwt.TokenExpiredError) {
      throw AppError.unauthorized('TOKEN_EXPIRED', 'El token de acceso ha expirado.');
    }
    throw AppError.unauthorized('INVALID_TOKEN', 'Token de acceso inválido.');
  }
}
