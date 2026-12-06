import { AppError } from '../../shared/errors/AppError';
import { verifyPassword } from '../../shared/security/password';
import { logsService } from '../logs/logs.service';
import { UserDto, usersRepository } from '../users/users.repository';
import { LoginInput } from './auth.schema';
import { signAccessToken } from './token.service';

export interface LoginResult {
  token: string;
  user: UserDto;
}

export const authService = {
  async login(input: LoginInput): Promise<LoginResult> {
    const userWithPassword = await usersRepository.findActiveByEmailWithPassword(input.email);

    if (!userWithPassword) {
      await logsService.record({
        userId: null,
        username: input.email,
        action: 'LOGIN_FAILED',
        module: 'auth',
        metadata: { reason: 'user_not_found' },
      });
      throw AppError.unauthorized('INVALID_CREDENTIALS', 'Credenciales inválidas.');
    }

    if (!userWithPassword.isActive) {
      await logsService.record({
        userId: userWithPassword.id,
        username: userWithPassword.username,
        action: 'LOGIN_FAILED',
        module: 'auth',
        metadata: { reason: 'account_suspended' },
      });
      throw AppError.unauthorized('ACCOUNT_SUSPENDED', 'La cuenta se encuentra suspendida.');
    }

    const validPassword = await verifyPassword(input.password, userWithPassword.password);
    if (!validPassword) {
      await logsService.record({
        userId: userWithPassword.id,
        username: userWithPassword.username,
        action: 'LOGIN_FAILED',
        module: 'auth',
        metadata: { reason: 'invalid_password' },
      });
      throw AppError.unauthorized('INVALID_CREDENTIALS', 'Credenciales inválidas.');
    }

    const { password: _password, tokenVersion, ...user } = userWithPassword;
    const token = signAccessToken({ sub: user.id, role: user.role, tv: tokenVersion });

    await logsService.record({
      userId: user.id,
      username: user.username,
      action: 'LOGIN_SUCCESS',
      module: 'auth',
      resourceId: user.id,
    });

    return { token, user };
  },
};
