import { Document, Schema, Types, model } from 'mongoose';
import { env } from '../../shared/config/env';

export type AuditModule = 'auth' | 'users' | 'pedidos' | 'storages';

export interface LogDocument extends Document {
  userId: Types.ObjectId | null;
  username: string;
  action: string;
  module: AuditModule;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const logSchema = new Schema<LogDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    username: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true, index: true },
    module: {
      type: String,
      required: true,
      enum: ['auth', 'users', 'pedidos', 'storages'],
      index: true,
    },
    resourceId: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

if (env.LOG_RETENTION_DAYS > 0) {
  logSchema.index({ createdAt: 1 }, { expireAfterSeconds: env.LOG_RETENTION_DAYS * 86400 });
} else {
  logSchema.index({ createdAt: -1 });
}

export const LogModel = model<LogDocument>('Log', logSchema, 'logs');
