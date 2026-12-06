import { z } from 'zod';
import { paginationQuerySchema } from '../../shared/http/pagination';

export const userRoleSchema = z.enum(['operario', 'admin']);

export const createUserBodySchema = z
  .object({
    username: z.string().trim().min(2).max(60),
    dni: z.number().int().min(1),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(72),
    role: userRoleSchema.default('operario'),
    imagen: z.string().url().optional(),
  })
  .strict();

export const updateMyProfileBodySchema = z
  .object({
    username: z.string().trim().min(2).max(60).optional(),
    imagen: z.string().url().optional(),
  })
  .strict()
  .refine((data) => data.username !== undefined || data.imagen !== undefined, {
    message: 'Debe enviar al menos un campo para actualizar.',
  });

export const changePasswordBodySchema = z
  .object({
    currentPassword: z.string().min(8),
    newPassword: z.string().min(8).max(72),
  })
  .strict();

export const adminUpdateUserBodySchema = z
  .object({
    username: z.string().trim().min(2).max(60).optional(),
    dni: z.number().int().min(1).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    imagen: z.string().url().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.username !== undefined ||
      data.dni !== undefined ||
      data.email !== undefined ||
      data.imagen !== undefined,
    { message: 'Debe enviar al menos un campo para actualizar.' },
  );

export const updateUserRoleBodySchema = z
  .object({
    role: userRoleSchema,
  })
  .strict();

export const updateUserStatusBodySchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const listUsersQuerySchema = paginationQuerySchema.extend({
  role: userRoleSchema.optional(),
});

export type CreateUserInput = z.infer<typeof createUserBodySchema>;
export type UpdateMyProfileInput = z.infer<typeof updateMyProfileBodySchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordBodySchema>;
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserBodySchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleBodySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusBodySchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
