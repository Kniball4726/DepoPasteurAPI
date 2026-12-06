import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { AppError, ErrorDetail } from '../errors/AppError';

export interface ValidationSchemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

function formatZodIssues(error: ZodError, location: string): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : location,
    message: issue.message,
  }));
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const validated: NonNullable<Request['validated']> = { ...(req.validated ?? {}) };

    try {
      if (schemas.params) {
        validated.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        validated.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        validated.body = schemas.body.parse(req.body);
      }
      req.validated = validated;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const location = schemas.body ? 'body' : schemas.params ? 'params' : 'query';
        next(
          AppError.badRequest(
            'VALIDATION_ERROR',
            'Los datos enviados no cumplen con el esquema esperado.',
            formatZodIssues(err, location),
          ),
        );
        return;
      }
      next(err);
    }
  };
}
