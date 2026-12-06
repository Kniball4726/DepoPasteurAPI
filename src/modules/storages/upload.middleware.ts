import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/AppError';

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export function generateSafeStorageKey(mimeType: string): string {
  const ext = ALLOWED_MIME_EXTENSIONS[mimeType] ?? '';
  const suffix = crypto.randomUUID().slice(0, 8);
  return `file-${Date.now()}-${suffix}${ext}`;
}

export const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!Object.prototype.hasOwnProperty.call(ALLOWED_MIME_EXTENSIONS, file.mimetype)) {
      cb(
        AppError.unsupportedMediaType(
          'UNSUPPORTED_MEDIA_TYPE',
          `Tipo de archivo no permitido (${file.mimetype}). Permitidos: JPEG, PNG, WEBP, PDF.`,
        ),
      );
      return;
    }
    cb(null, true);
  },
}).single('file');
