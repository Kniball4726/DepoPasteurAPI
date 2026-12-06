import { UserRole } from '../../shared/types/express';
import { UserDocument, UserModel } from './user.model';
import { toUserDto, UserAuthRecord, UserDto, UserWithPassword } from './users.mapper';

export type { UserAuthRecord, UserDto, UserWithPassword } from './users.mapper';
export { toUserDto } from './users.mapper';

export interface CreateUserRecord {
  username: string;
  dni: number;
  email: string;
  password: string;
  role: UserRole;
  imagen?: string;
}

export const usersRepository = {
  async create(data: CreateUserRecord): Promise<UserDto> {
    const doc = await UserModel.create(data);
    return toUserDto(doc);
  },

  async findActiveById(id: string): Promise<UserDto | null> {
    const doc = await UserModel.findOne({ _id: id, deletedAt: null });
    return doc ? toUserDto(doc) : null;
  },

  async findActiveAuthById(id: string): Promise<UserAuthRecord | null> {
    const doc = await UserModel.findOne({ _id: id, deletedAt: null }).select('+tokenVersion');
    if (!doc) return null;
    return { ...toUserDto(doc), tokenVersion: doc.tokenVersion ?? 0 };
  },

  async findActiveByIdWithPassword(id: string): Promise<UserWithPassword | null> {
    const doc = await UserModel.findOne({ _id: id, deletedAt: null }).select(
      '+password +tokenVersion',
    );
    if (!doc) return null;
    return { ...toUserDto(doc), password: doc.password, tokenVersion: doc.tokenVersion ?? 0 };
  },

  async findActiveByEmailWithPassword(email: string): Promise<UserWithPassword | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase(), deletedAt: null }).select(
      '+password +tokenVersion',
    );
    if (!doc) return null;
    return { ...toUserDto(doc), password: doc.password, tokenVersion: doc.tokenVersion ?? 0 };
  },

  async existsActiveByEmailOrDni(
    email?: string,
    dni?: number,
    excludeId?: string,
  ): Promise<boolean> {
    const orConditions: Record<string, unknown>[] = [];
    if (email !== undefined) orConditions.push({ email: email.toLowerCase() });
    if (dni !== undefined) orConditions.push({ dni });
    if (orConditions.length === 0) return false;

    const query: Record<string, unknown> = { deletedAt: null, $or: orConditions };
    if (excludeId) query._id = { $ne: excludeId };

    return Boolean(await UserModel.exists(query));
  },

  async countActiveByRole(role: UserRole): Promise<number> {
    return UserModel.countDocuments({ role, isActive: true, deletedAt: null });
  },

  async findPaginated(
    role: UserRole | undefined,
    page: number,
    limit: number,
  ): Promise<{ items: UserDto[]; total: number }> {
    const query: Record<string, unknown> = { deletedAt: null };
    if (role) query.role = role;

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      UserModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      UserModel.countDocuments(query),
    ]);

    return { items: docs.map(toUserDto), total };
  },

  async updateActiveById(
    id: string,
    update: Partial<
      Pick<UserDocument, 'username' | 'dni' | 'email' | 'imagen' | 'role' | 'isActive' | 'password'>
    >,
  ): Promise<UserDto | null> {
    const doc = await UserModel.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $set: update },
      { new: true, runValidators: true },
    );
    return doc ? toUserDto(doc) : null;
  },

  async incrementTokenVersion(id: string): Promise<boolean> {
    const result = await UserModel.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $inc: { tokenVersion: 1 } },
      { new: true },
    );
    return Boolean(result);
  },

  async softDeleteById(id: string): Promise<boolean> {
    const result = await UserModel.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $set: { deletedAt: new Date(), isActive: false }, $inc: { tokenVersion: 1 } },
      { new: true },
    );
    return Boolean(result);
  },
};
