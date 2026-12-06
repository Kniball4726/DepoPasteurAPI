import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../errors/AppError';
import { logger } from '../logger/logger';
import { notifyServerError } from '../logger/slackNotifier';
import { captureServerError } from '../observability/sentry';

interface MongoDuplicateError {
  code: number;
  keyValue?: Record<string, unknown>;
}

function isMongoDuplicateError(err: unknown): err is MongoDuplicateError {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code: unknown }).code === 11000;
}

function mapKnownError(err: unknown): AppError | null {
  if (err instanceof AppError) return err;

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return AppError.payloadTooLarge('FILE_TOO_LARGE', 'El archivo excede el tamaño máximo permitido.');
    }
    return AppError.badRequest('UPLOAD_ERROR', err.message);
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    return AppError.badRequest('INVALID_JSON', 'El cuerpo JSON enviado no es válido.');
  }

  if (isMongoDuplicateError(err)) {
    const field = err.keyValue ? Object.keys(err.keyValue).join(', ') : 'campo único';
    return AppError.conflict('DUPLICATE_RESOURCE', `Ya existe un registro activo con ese ${field}.`);
  }

  if (err instanceof Error && err.name === 'CastError') {
    return AppError.badRequest('INVALID_ID', 'El identificador proporcionado no es válido.');
  }

  return null;
}

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const mapped = mapKnownError(err);
  const requestId = req.requestId;

  if (mapped) {
    if (mapped.statusCode >= 500) {
      const ctx = {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: mapped.statusCode,
        code: mapped.code,
      };
      logger.error({ err, ...ctx }, mapped.message);
      notifyServerError({ ...ctx, message: mapped.message });
      captureServerError(err, ctx);
    }

    res.status(mapped.statusCode).json({
      error: {
        code: mapped.code,
        message: mapped.message,
        ...(requestId ? { requestId } : {}),
        ...(mapped.details ? { details: mapped.details } : {}),
      },
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Error interno del servidor';
  const ctx = {
    requestId,
    method: req.method,
    path: req.originalUrl,
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
  };
  logger.error({ err, ...ctx }, 'Unhandled server error');
  notifyServerError({ ...ctx, message });
  captureServerError(err, ctx);

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ocurrió un error interno inesperado.',
      ...(requestId ? { requestId } : {}),
    },
  });
}

export function notFoundMiddleware(req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound('ROUTE_NOT_FOUND', `Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}
