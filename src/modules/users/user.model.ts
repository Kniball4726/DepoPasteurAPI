import { Document, Schema, model } from 'mongoose';
import { UserRole } from '../../shared/types/express';

export const DEFAULT_USER_AVATAR =
  'https://icon-library.com/images/anonymous-avatar-icon/anonymous-avatar-icon-25.jpg';

export interface UserDocument extends Document {
  username: string;
  dni: number;
  email: string;
  password: string;
  role: UserRole;
  isActive: boolean;
  tokenVersion: number;
  imagen: string;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    username: { type: String, required: true, trim: true },
    dni: { type: Number, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['operario', 'admin'], required: true, default: 'operario' },
    isActive: { type: Boolean, default: true, index: true },
    tokenVersion: { type: Number, default: 0, select: false },
    imagen: { type: String, default: DEFAULT_USER_AVATAR },
    deletedAt: { type: Date, default: null, index: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
userSchema.index({ dni: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });

export const UserModel = model<UserDocument>('User', userSchema, 'users');
