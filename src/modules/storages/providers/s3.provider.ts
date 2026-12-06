import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../../shared/config/env';
import { AppError } from '../../../shared/errors/AppError';
import { SignedUrlResult, StorageProvider, UploadObjectInput } from './storage.provider';

export interface S3ProviderConfig {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

export class S3StorageProvider implements StorageProvider {
  public readonly name = 's3' as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: S3ProviderConfig, client?: S3Client) {
    this.bucket = config.bucket;
    this.client =
      client ??
      new S3Client({
        region: config.region,
        ...(config.endpoint ? { endpoint: config.endpoint } : {}),
        forcePathStyle: config.forcePathStyle,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      });
  }

  async upload(input: UploadObjectInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.buffer,
        ContentType: input.mimeType,
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  async getReadStream(key: string): Promise<Readable> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );

    if (!response.Body) {
      throw AppError.notFound('STORAGE_FILE_MISSING', 'No se encontró el objeto en S3/R2.');
    }

    if (response.Body instanceof Readable) {
      return response.Body;
    }

    const bytes = await response.Body.transformToByteArray();
    return Readable.from(Buffer.from(bytes));
  }

  async getAccessUrl(_itemId: string, key: string, ttlSeconds: number): Promise<SignedUrlResult> {
    const url = await getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: ttlSeconds },
    );

    return { url, expiresInSeconds: ttlSeconds };
  }

  buildReferenceUrl(itemId: string, _key: string): string {
    const baseUrl = env.PUBLIC_URL.replace(/\/+$/, '');
    return `${baseUrl}/api/v1/storages/${itemId}/download`;
  }
}
