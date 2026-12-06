import { IncomingWebhook } from '@slack/webhook';
import { env } from '../config/env';
import { logger } from './logger';

const webhook = env.SLACK_WEBHOOK_URL ? new IncomingWebhook(env.SLACK_WEBHOOK_URL) : null;

export interface SlackErrorPayload {
  requestId?: string;
  method: string;
  path: string;
  statusCode: number;
  code: string;
  message: string;
}

export function notifyServerError(payload: SlackErrorPayload): void {
  if (!webhook || env.NODE_ENV === 'test') {
    return;
  }

  const reqTag = payload.requestId ? ` [req:${payload.requestId}]` : '';
  const text = `[DepoPasteurAPI]${reqTag} ${payload.statusCode} ${payload.method} ${payload.path} (${payload.code}): ${payload.message}`;
  webhook.send({ text }).catch((err: unknown) => {
    logger.warn({ err }, 'No se pudo enviar notificación de error a Slack');
  });
}
