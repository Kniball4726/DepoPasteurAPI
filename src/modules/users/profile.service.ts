import { AppError } from '../../shared/errors/AppError';
import { hashPassword, verifyPassword } from '../../shared/security/password';
import { AuthenticatedUser } from '../../shared/types/express';
import { logsService } from '../logs/logs.service';
import { UserDto, usersRepository } from './users.repository';
import { ChangePasswordInput, UpdateMyProfileInput } from './users.schema';

export const profileService = {
  async updateMyProfile(actor: AuthenticatedUser, input: UpdateMyProfileInput): Promise<UserDto> {
    const updated = await usersRepository.updateActiveById(actor.id, input);
    if (!updated) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'USER_UPDATED',
      module: 'users',
      resourceId: actor.id,
      metadata: { selfUpdate: true },
    });

    return updated;
  },

  async changeMyPassword(actor: AuthenticatedUser, input: ChangePasswordInput): Promise<void> {
    const user = await usersRepository.findActiveByIdWithPassword(actor.id);
    if (!user) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    const isValid = await verifyPassword(input.currentPassword, user.password);
    if (!isValid) {
      throw AppError.unauthorized('INVALID_CREDENTIALS', 'La contraseña actual es incorrecta.');
    }

    const newHash = await hashPassword(input.newPassword);
    await usersRepository.updateActiveById(actor.id, { password: newHash });

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'USER_PASSWORD_CHANGED',
      module: 'users',
      resourceId: actor.id,
    });
  },
};
