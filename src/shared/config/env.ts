import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanFlagSchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((val) => val === true || val === 'true' || val === '1');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DB_URI_MONGO: z.string().min(1).default('mongodb://localhost:27017/depopasteur'),
    PUBLIC_URL: z.string().url().default('http://localhost:5000'),
    CORS_ORIGINS: z.string().default('*'),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).optional(),
    ENABLE_DOCS: booleanFlagSchema.optional(),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
    JWT_EXPIRES_IN: z.string().min(1).default('7d'),
    STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    STORAGE_PUBLIC_STATIC: booleanFlagSchema.optional(),
    STORAGE_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
    MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().max(50).default(5),
    S3_BUCKET: z.string().optional().default(''),
    S3_REGION: z.string().optional().default('auto'),
    S3_ENDPOINT: z.string().optional().default(''),
    S3_ACCESS_KEY_ID: z.string().optional().default(''),
    S3_SECRET_ACCESS_KEY: z.string().optional().default(''),
    S3_FORCE_PATH_STYLE: booleanFlagSchema.optional().default(false),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_RETENTION_DAYS: z.coerce.number().int().min(0).max(3650).default(365),
    SLACK_WEBHOOK_URL: z.string().optional().default(''),
    SENTRY_DSN: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.CORS_ORIGINS.trim() === '*') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGINS'],
          message: 'CORS_ORIGINS no puede ser "*" en producción.',
        });
      }
      if (data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET debe tener al menos 32 caracteres en producción.',
        });
      }
    }

    if (data.STORAGE_PROVIDER === 's3') {
      const requiredS3: Array<keyof typeof data> = [
        'S3_BUCKET',
        'S3_ACCESS_KEY_ID',
        'S3_SECRET_ACCESS_KEY',
      ];
      for (const key of requiredS3) {
        if (!data[key]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} es obligatorio cuando STORAGE_PROVIDER=s3.`,
          });
        }
      }
    }
  });

export type RawEnvConfig = z.infer<typeof envSchema>;

export interface EnvConfig extends Omit<RawEnvConfig, 'TRUST_PROXY' | 'ENABLE_DOCS' | 'STORAGE_PUBLIC_STATIC'> {
  TRUST_PROXY: number;
  ENABLE_DOCS: boolean;
  STORAGE_PUBLIC_STATIC: boolean;
}

export function parseEnv(input: Record<string, string | undefined>): EnvConfig {
  const isTest = input.NODE_ENV === 'test';
  const raw = {
    ...input,
    JWT_SECRET:
      input.JWT_SECRET || (isTest ? 'test-jwt-secret-key-with-at-least-32-chars' : undefined),
    LOG_LEVEL: input.LOG_LEVEL || (isTest ? 'silent' : 'info'),
  };

  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuración de entorno inválida: ${issues}`);
  }

  const isProd = parsed.data.NODE_ENV === 'production';
  return {
    ...parsed.data,
    TRUST_PROXY: parsed.data.TRUST_PROXY ?? (isProd ? 1 : 0),
    ENABLE_DOCS: parsed.data.ENABLE_DOCS ?? !isProd,
    STORAGE_PUBLIC_STATIC: parsed.data.STORAGE_PUBLIC_STATIC ?? !isProd,
  };
}

export const env: EnvConfig = parseEnv(process.env);
