import { AppError } from '../../shared/errors/AppError';
import { AuthenticatedUser } from '../../shared/types/express';
import { logsService } from '../logs/logs.service';
import { ensureNotLastAdmin, ensureNotSelfSuspension } from './users.policy';
import { UserDto, usersRepository } from './users.repository';

export const sessionsService = {
  async updateStatus(
    id: string,
    isActive: boolean,
    actor: AuthenticatedUser,
  ): Promise<UserDto> {
    ensureNotSelfSuspension(id, actor.id, isActive);

    const target = await usersRepository.findActiveById(id);
    if (!target) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    if (!isActive && target.isActive && target.role === 'admin') {
      await ensureNotLastAdmin(target.role);
    }

    const updated = await usersRepository.updateActiveById(id, { isActive });
    if (!updated) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    if (!isActive) {
      await usersRepository.incrementTokenVersion(id);
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'USER_STATUS_CHANGED',
      module: 'users',
      resourceId: id,
      metadata: { isActive },
    });

    return updated;
  },

  async revokeUserSessions(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<{ id: string; revoked: true }> {
    const ok = await usersRepository.incrementTokenVersion(id);
    if (!ok) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'SESSIONS_REVOKED',
      module: 'users',
      resourceId: id,
    });

    return { id, revoked: true };
  },

  async logoutAll(actor: AuthenticatedUser): Promise<{ revoked: true }> {
    await usersRepository.incrementTokenVersion(actor.id);

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'SESSIONS_REVOKED',
      module: 'auth',
      resourceId: actor.id,
      metadata: { selfLogout: true },
    });

    return { revoked: true };
  },
};
