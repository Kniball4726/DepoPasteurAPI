import { AppError } from '../../shared/errors/AppError';
import { buildPaginationMeta, PaginationMeta } from '../../shared/http/pagination';
import { hashPassword } from '../../shared/security/password';
import { AuthenticatedUser, UserRole } from '../../shared/types/express';
import { logsService } from '../logs/logs.service';
import {
  ensureNotLastAdmin,
  ensureNotSelfDeletion,
  ensureUniqueEmailAndDni,
} from './users.policy';
import { UserDto, usersRepository } from './users.repository';
import { AdminUpdateUserInput, CreateUserInput, ListUsersQuery } from './users.schema';

export const usersService = {
  async create(input: CreateUserInput, actor: AuthenticatedUser): Promise<UserDto> {
    await ensureUniqueEmailAndDni(input.email, input.dni);
    const passwordHash = await hashPassword(input.password);

    const user = await usersRepository.create({
      username: input.username,
      dni: input.dni,
      email: input.email,
      password: passwordHash,
      role: input.role,
      ...(input.imagen ? { imagen: input.imagen } : {}),
    });

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'USER_CREATED',
      module: 'users',
      resourceId: user.id,
      metadata: { assignedRole: user.role },
    });

    return user;
  },

  async list(query: ListUsersQuery): Promise<{ items: UserDto[]; meta: PaginationMeta }> {
    const { items, total } = await usersRepository.findPaginated(
      query.role,
      query.page,
      query.limit,
    );
    return {
      items,
      meta: buildPaginationMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<UserDto> {
    const user = await usersRepository.findActiveById(id);
    if (!user) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }
    return user;
  },

  async adminUpdate(
    id: string,
    input: AdminUpdateUserInput,
    actor: AuthenticatedUser,
  ): Promise<UserDto> {
    await this.getById(id);
    await ensureUniqueEmailAndDni(input.email, input.dni, id);

    const updated = await usersRepository.updateActiveById(id, input);
    if (!updated) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'USER_UPDATED',
      module: 'users',
      resourceId: id,
    });

    return updated;
  },

  async updateRole(id: string, newRole: UserRole, actor: AuthenticatedUser): Promise<UserDto> {
    const target = await this.getById(id);
    if (target.role === 'admin' && newRole === 'operario') {
      await ensureNotLastAdmin(target.role);
    }

    const updated = await usersRepository.updateActiveById(id, { role: newRole });
    if (!updated) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'USER_ROLE_CHANGED',
      module: 'users',
      resourceId: id,
      metadata: { previousRole: target.role, newRole },
    });

    return updated;
  },

  async deleteById(id: string, actor: AuthenticatedUser): Promise<{ id: string; deleted: true }> {
    ensureNotSelfDeletion(id, actor.id);

    const target = await this.getById(id);
    await ensureNotLastAdmin(target.role);

    const deleted = await usersRepository.softDeleteById(id);
    if (!deleted) {
      throw AppError.notFound('USER_NOT_FOUND', 'Usuario no encontrado.');
    }

    await logsService.record({
      userId: actor.id,
      username: actor.username,
      action: 'USER_DELETED',
      module: 'users',
      resourceId: id,
    });

    return { id, deleted: true };
  },
};
