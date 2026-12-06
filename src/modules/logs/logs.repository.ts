import { Types } from 'mongoose';
import { AuditModule, LogDocument, LogModel } from './log.model';

export interface AuditLogDto {
  id: string;
  userId: string | null;
  username: string;
  action: string;
  module: AuditModule;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CreateLogInput {
  userId?: string | null;
  username: string;
  action: string;
  module: AuditModule;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface LogFilter {
  module?: AuditModule;
  action?: string;
  userId?: string;
}

function toAuditLogDto(doc: LogDocument): AuditLogDto {
  return {
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : null,
    username: doc.username,
    action: doc.action,
    module: doc.module,
    resourceId: doc.resourceId ?? null,
    metadata: doc.metadata ?? {},
    createdAt: doc.createdAt.toISOString(),
  };
}

export const logsRepository = {
  async create(input: CreateLogInput): Promise<AuditLogDto> {
    const doc = await LogModel.create({
      userId: input.userId ? new Types.ObjectId(input.userId) : null,
      username: input.username,
      action: input.action,
      module: input.module,
      resourceId: input.resourceId ?? null,
      metadata: input.metadata ?? {},
    });
    return toAuditLogDto(doc);
  },

  async findPaginated(
    filter: LogFilter,
    page: number,
    limit: number,
  ): Promise<{ items: AuditLogDto[]; total: number }> {
    const query: Record<string, unknown> = {};
    if (filter.module) query.module = filter.module;
    if (filter.action) query.action = filter.action;
    if (filter.userId) query.userId = new Types.ObjectId(filter.userId);

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      LogModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      LogModel.countDocuments(query),
    ]);

    return {
      items: docs.map(toAuditLogDto),
      total,
    };
  },
};
