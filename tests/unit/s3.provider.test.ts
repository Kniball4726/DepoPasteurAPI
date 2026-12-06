import { Readable } from 'node:stream';
import { S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import { S3StorageProvider } from '../../src/modules/storages/providers/s3.provider';

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn().mockResolvedValue('https://r2.example.com/bucket/file.pdf?sig=123'),
}));

describe('S3StorageProvider', () => {
  const baseConfig = {
    bucket: 'depopasteur-files',
    region: 'auto',
    endpoint: 'https://account.r2.cloudflarestorage.com',
    accessKeyId: 'test-key',
    secretAccessKey: 'test-secret',
    forcePathStyle: true,
  };

  it('uploads, streams, generates presigned URL and deletes objects via S3Client', async () => {
    const sendMock = vi.fn().mockImplementation(async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === 'GetObjectCommand') {
        return { Body: Readable.from(Buffer.from('pdf-bytes')) };
      }
      return {};
    });

    const mockClient = { send: sendMock } as unknown as S3Client;
    const provider = new S3StorageProvider(baseConfig, mockClient);

    await provider.upload({
      key: 'file-1.pdf',
      buffer: Buffer.from('pdf-bytes'),
      mimeType: 'application/pdf',
    });

    const stream = await provider.getReadStream('file-1.pdf');
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
    }
    expect(Buffer.concat(chunks).toString('utf-8')).toBe('pdf-bytes');

    const signed = await provider.getAccessUrl('507f1f77bcf86cd799439011', 'file-1.pdf', 300);
    expect(signed.url).toContain('https://r2.example.com/bucket/file.pdf');
    expect(signed.expiresInSeconds).toBe(300);

    await provider.delete('file-1.pdf');
    expect(sendMock).toHaveBeenCalledTimes(3);
  });
});
