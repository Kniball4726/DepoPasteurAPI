import { env } from '../../../shared/config/env';
import { LocalStorageProvider } from './local.provider';
import { S3StorageProvider } from './s3.provider';
import { StorageProvider } from './storage.provider';

export function createStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === 's3') {
    return new S3StorageProvider({
      bucket: env.S3_BUCKET,
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT || undefined,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
    });
  }

  return new LocalStorageProvider();
}
