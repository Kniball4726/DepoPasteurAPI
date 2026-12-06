import { UserRole } from '../../shared/types/express';
import { UserDocument } from './user.model';

export interface UserDto {
  id: string;
  username: string;
  dni: number;
  email: string;
  role: UserRole;
  isActive: boolean;
  imagen: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserAuthRecord extends UserDto {
  tokenVersion: number;
}

export interface UserWithPassword extends UserAuthRecord {
  password: string;
}

export function toUserDto(doc: UserDocument): UserDto {
  return {
    id: doc._id.toString(),
    username: doc.username,
    dni: doc.dni,
    email: doc.email,
    role: doc.role,
    isActive: doc.isActive ?? true,
    imagen: doc.imagen,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
