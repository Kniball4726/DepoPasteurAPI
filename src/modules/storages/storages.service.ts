import { Readable } from 'node:stream';
import { Types } from 'mongoose';
import { env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/AppError';
import { buildPaginationMeta, PaginationMeta } from '../../shared/http/pagination';
import { logger } from '../../shared/logger/logger';
import { AuthenticatedUser } from '../../shared/types/express';
import { logsService } from '../logs/logs.service';
import { SignedUrlResult, StorageProvider } from './providers/storage.provider';
import { createStorageProvider } from './providers/storage.provider.factory';
import { StorageDto, storagesRepository } from './storages.repository';
import { generateSafeStorageKey } from './upload.middleware';

export type StorageReferenceChecker = (storageId: string) => Promise<boolean>;

export interface StorageDownloadResult {
  stream: Readable;
  mimeType: string;
  originalName: string;
  size: number;
}

export function createStoragesService(
  isStorageReferenced: StorageReferenceChecker,
  provider: StorageProvider = createStorageProvider(),
) {
  return {
    async upload(
      file: Express.Multer.File | undefined,
      actor: AuthenticatedUser,
    ): Promise<StorageDto> {
      if (!file) {
        throw AppError.badRequest('FILE_REQUIRED', 'Debe adjuntar un archivo en el campo "file".');
      }

      const id = new Types.ObjectId().toString();
      const storageKey = generateSafeStorageKey(file.mimetype);

      await provider.upload({
        key: storageKey,
        buffer: file.buffer,
        mimeType: file.mimetype,
      });

      try {
        const storageItem = await storagesRepository.create({
          id,
          filename: storageKey,
          storageKey,
          provider: provider.name,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          url: provider.buildReferenceUrl(id, storageKey),
          uploadedBy: actor.id,
        });

        await logsService.record({
          userId: actor.id,
          username: actor.username,
          action: 'STORAGE_UPLOADED',
          module: 'storages',
          resourceId: storageItem.id,
          metadata: {
            provider: storageItem.provider,
            mimeType: storageItem.mimeType,
            size: storageItem.size,
          },
        });

        return storageItem;
      } catch (err) {
        await provider.delete(storageKey).catch((rollbackErr: unknown) => {
          logger.warn({ err: rollbackErr, storageKey }, 'Falló rollback de archivo tras error DB');
        });
        throw err;
      }
    },

    async list(page: number, limit: number): Promise<{ items: StorageDto[]; meta: PaginationMeta }> {
      const { items, total } = await storagesRepository.findPaginated(page, limit);
      return {
        items,
        meta: buildPaginationMeta(page, limit, total),
      };
    },

    async getById(id: string): Promise<StorageDto> {
      const item = await storagesRepository.findActiveById(id);
      if (!item) {
        throw AppError.notFound('STORAGE_NOT_FOUND', 'Archivo no encontrado.');
      }
      return item;
    },

    async download(id: string): Promise<StorageDownloadResult> {
      const item = await this.getById(id);
      const stream = await provider.getReadStream(item.storageKey);
      return {
        stream,
        mimeType: item.mimeType,
        originalName: item.originalName,
        size: item.size,
      };
    },

    async getAccessUrl(id: string): Promise<SignedUrlResult> {
      const item = await this.getById(id);
      return provider.getAccessUrl(item.id, item.storageKey, env.STORAGE_SIGNED_URL_TTL_SECONDS);
    },

    async deleteById(id: string, actor: AuthenticatedUser): Promise<{ id: string; deleted: true }> {
      const item = await this.getById(id);
      const inUse = await isStorageReferenced(id);
      if (inUse) {
        throw AppError.conflict(
          'STORAGE_IN_USE',
          'No se puede eliminar el archivo porque está vinculado a un pedido activo.',
        );
      }

      await storagesRepository.softDeleteById(id);
      await provider.delete(item.storageKey);

      await logsService.record({
        userId: actor.id,
        username: actor.username,
        action: 'STORAGE_DELETED',
        module: 'storages',
        resourceId: id,
        metadata: { filename: item.filename, provider: item.provider },
      });

      return { id, deleted: true };
    },
  };
}

export type StoragesService = ReturnType<typeof createStoragesService>;
