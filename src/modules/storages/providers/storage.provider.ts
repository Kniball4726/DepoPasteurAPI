import { Readable } from 'node:stream';

export type StorageProviderType = 'local' | 's3';

export interface UploadObjectInput {
  key: string;
  buffer: Buffer;
  mimeType: string;
}

export interface SignedUrlResult {
  url: string;
  expiresInSeconds: number;
}

export interface StorageProvider {
  readonly name: StorageProviderType;
  upload(input: UploadObjectInput): Promise<void>;
  delete(key: string): Promise<void>;
  getReadStream(key: string): Promise<Readable>;
  getAccessUrl(itemId: string, key: string, ttlSeconds: number): Promise<SignedUrlResult>;
  buildReferenceUrl(itemId: string, key: string): string;
}
