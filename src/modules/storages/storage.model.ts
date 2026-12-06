import { Document, Schema, Types, model } from 'mongoose';
import { StorageProviderType } from './providers/storage.provider';

export interface StorageDocument extends Document {
  filename: string;
  storageKey: string;
  provider: StorageProviderType;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  uploadedBy: Types.ObjectId;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const storageSchema = new Schema<StorageDocument>(
  {
    filename: { type: String, required: true, trim: true },
    storageKey: { type: String, required: true, trim: true },
    provider: { type: String, enum: ['local', 's3'], required: true, default: 'local' },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true, min: 0 },
    url: { type: String, required: true, trim: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    deletedAt: { type: Date, default: null, index: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const StorageModel = model<StorageDocument>('Storage', storageSchema, 'storages');
