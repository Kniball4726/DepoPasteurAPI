import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { env } from '../../../shared/config/env';
import { AppError } from '../../../shared/errors/AppError';
import { logger } from '../../../shared/logger/logger';
import { SignedUrlResult, StorageProvider, UploadObjectInput } from './storage.provider';

export function resolveUploadDir(): string {
  const dir = path.resolve(process.cwd(), env.UPLOAD_DIR);
  fsSync.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeLocalPath(key: string): string {
  const safeName = path.basename(key);
  return path.join(resolveUploadDir(), safeName);
}

export class LocalStorageProvider implements StorageProvider {
  public readonly name = 'local' as const;

  async upload(input: UploadObjectInput): Promise<void> {
    const filePath = safeLocalPath(input.key);
    await fs.writeFile(filePath, input.buffer);
  }

  async delete(key: string): Promise<void> {
    const filePath = safeLocalPath(key);
    try {
      await fs.unlink(filePath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        logger.warn({ err, key }, 'No se pudo eliminar el archivo físico local');
      }
    }
  }

  async getReadStream(key: string): Promise<Readable> {
    const filePath = safeLocalPath(key);
    try {
      await fs.access(filePath);
    } catch {
      throw AppError.notFound('STORAGE_FILE_MISSING', 'El archivo físico no existe en almacenamiento.');
    }
    return fsSync.createReadStream(filePath);
  }

  async getAccessUrl(itemId: string, _key: string, ttlSeconds: number): Promise<SignedUrlResult> {
    const baseUrl = env.PUBLIC_URL.replace(/\/+$/, '');
    return {
      url: `${baseUrl}/api/v1/storages/${itemId}/download`,
      expiresInSeconds: ttlSeconds,
    };
  }

  buildReferenceUrl(itemId: string, key: string): string {
    const baseUrl = env.PUBLIC_URL.replace(/\/+$/, '');
    if (env.STORAGE_PUBLIC_STATIC) {
      return `${baseUrl}/uploads/${path.basename(key)}`;
    }
    return `${baseUrl}/api/v1/storages/${itemId}/download`;
  }
}
