import * as Sentry from '@sentry/node';
import { env } from '../config/env';

let initialized = false;

export function initSentry(): void {
  if (initialized || !env.SENTRY_DSN || env.NODE_ENV === 'test') {
    return;
  }

  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    sendDefaultPii: false,
    beforeSend(event) {
      if (event.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
      }
      return event;
    },
  });

  initialized = true;
}

export interface ErrorCaptureContext {
  requestId?: string;
  method: string;
  path: string;
  statusCode: number;
  code: string;
}

export function captureServerError(err: unknown, context: ErrorCaptureContext): void {
  if (!initialized) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context.requestId) scope.setTag('requestId', context.requestId);
    scope.setTag('errorCode', context.code);
    scope.setContext('http', {
      method: context.method,
      path: context.path,
      statusCode: context.statusCode,
    });
    Sentry.captureException(err);
  });
}
