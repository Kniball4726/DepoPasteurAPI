import { AppError } from '../../shared/errors/AppError';
import { UserRole } from '../../shared/types/express';
import { usersRepository } from './users.repository';

export async function ensureUniqueEmailAndDni(
  email?: string,
  dni?: number,
  excludeId?: string,
): Promise<void> {
  const exists = await usersRepository.existsActiveByEmailOrDni(email, dni, excludeId);
  if (exists) {
    throw AppError.conflict(
      'USER_ALREADY_EXISTS',
      'Ya existe un usuario activo con el mismo email o DNI.',
    );
  }
}

export async function ensureNotLastAdmin(targetRole: UserRole): Promise<void> {
  if (targetRole !== 'admin') return;
  const adminCount = await usersRepository.countActiveByRole('admin');
  if (adminCount <= 1) {
    throw AppError.conflict(
      'LAST_ADMIN_PROTECTED',
      'No se puede eliminar ni degradar al único administrador activo.',
    );
  }
}

export function ensureNotSelfDeletion(targetId: string, actorId: string): void {
  if (targetId === actorId) {
    throw AppError.conflict('CANNOT_DELETE_SELF', 'No puedes eliminar tu propia cuenta.');
  }
}

export function ensureNotSelfSuspension(
  targetId: string,
  actorId: string,
  isActive: boolean,
): void {
  if (!isActive && targetId === actorId) {
    throw AppError.conflict('CANNOT_SUSPEND_SELF', 'No puedes suspender tu propia cuenta.');
  }
}
