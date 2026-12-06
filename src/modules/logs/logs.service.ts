import { buildPaginationMeta, PaginationMeta } from '../../shared/http/pagination';
import { logger } from '../../shared/logger/logger';
import { AuditLogDto, CreateLogInput, logsRepository } from './logs.repository';
import { ListLogsQuery } from './logs.schema';

export const logsService = {
  async record(input: CreateLogInput): Promise<void> {
    try {
      await logsRepository.create(input);
    } catch (err) {
      logger.warn({ err, action: input.action, module: input.module }, 'Error al guardar log de auditoría');
    }
  },

  async list(query: ListLogsQuery): Promise<{ items: AuditLogDto[]; meta: PaginationMeta }> {
    const { items, total } = await logsRepository.findPaginated(
      {
        module: query.module,
        action: query.action,
        userId: query.userId,
      },
      query.page,
      query.limit,
    );

    return {
      items,
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },
};
