import { Types } from 'mongoose';
import { StorageProviderType } from './providers/storage.provider';
import { StorageDocument, StorageModel } from './storage.model';

export interface StorageDto {
  id: string;
  filename: string;
  storageKey: string;
  provider: StorageProviderType;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStorageRecord {
  id?: string;
  filename: string;
  storageKey: string;
  provider: StorageProviderType;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  uploadedBy: string;
}

function toStorageDto(doc: StorageDocument): StorageDto {
  return {
    id: doc._id.toString(),
    filename: doc.filename,
    storageKey: doc.storageKey,
    provider: doc.provider,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    url: doc.url,
    uploadedBy: doc.uploadedBy.toString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export const storagesRepository = {
  async create(input: CreateStorageRecord): Promise<StorageDto> {
    const doc = await StorageModel.create({
      ...(input.id ? { _id: new Types.ObjectId(input.id) } : {}),
      filename: input.filename,
      storageKey: input.storageKey,
      provider: input.provider,
      originalName: input.originalName,
      mimeType: input.mimeType,
      size: input.size,
      url: input.url,
      uploadedBy: new Types.ObjectId(input.uploadedBy),
    });
    return toStorageDto(doc);
  },

  async findActiveById(id: string): Promise<StorageDto | null> {
    const doc = await StorageModel.findOne({ _id: id, deletedAt: null });
    return doc ? toStorageDto(doc) : null;
  },

  async findPaginated(
    page: number,
    limit: number,
  ): Promise<{ items: StorageDto[]; total: number }> {
    const query = { deletedAt: null };
    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      StorageModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      StorageModel.countDocuments(query),
    ]);

    return { items: docs.map(toStorageDto), total };
  },

  async softDeleteById(id: string): Promise<StorageDto | null> {
    const doc = await StorageModel.findOneAndUpdate(
      { _id: id, deletedAt: null },
      { $set: { deletedAt: new Date() } },
      { new: true },
    );
    return doc ? toStorageDto(doc) : null;
  },
};
