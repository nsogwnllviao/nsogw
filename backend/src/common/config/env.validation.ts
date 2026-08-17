import { z } from 'zod';

const jwtTtlSchema = z
  .string()
  .regex(/^\d+[smhd]$/i, 'Must be a duration like 15m or 7d');

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    API_PREFIX: z.string().default('api/v1'),
    CORS_ORIGIN: z
      .string()
      .default('http://localhost:3000,http://127.0.0.1:3000'),

    DATABASE_URL: z.string().min(1),

    REDIS_HOST: z.string().default('localhost'),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_URL: z.string().default('redis://localhost:6379'),

    MINIO_ENDPOINT: z.string().default('localhost'),
    MINIO_API_PORT: z.coerce.number().int().positive().default(9000),
    MINIO_BUCKET: z.string().default('novis'),
    MINIO_ROOT_USER: z.string().default('novisminio'),
    MINIO_ROOT_PASSWORD: z.string().min(1),
    MINIO_USE_SSL: z
      .union([z.boolean(), z.string()])
      .transform((value) => value === true || value === 'true')
      .default(false),
    MINIO_PUBLIC_ENDPOINT: z.string().optional(),
    MINIO_PUBLIC_PORT: z.coerce.number().int().positive().optional(),
    MINIO_PUBLIC_USE_SSL: z.union([z.boolean(), z.string()]).optional(),

    OCR_PROVIDER: z.enum(['tesseract', 'google-vision', 'fake']).optional(),
    GOOGLE_VISION_API_KEY: z.string().optional().default(''),

    JWT_ACCESS_SECRET: z.string().min(16),
    JWT_REFRESH_SECRET: z.string().min(16),
    JWT_ACCESS_TTL: jwtTtlSchema.default('15m'),
    JWT_REFRESH_TTL: jwtTtlSchema.default('7d'),

    LLM_API_KEY: z.string().optional().default(''),
    LLM_BASE_URL: z.string().default('https://api.openai.com/v1'),
    LLM_MODEL: z.string().default('gpt-4o-mini'),
    LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),

    PAYMENT_PROVIDER: z.enum(['fake', 'zarinpal']).default('fake'),
    ZARINPAL_MERCHANT_ID: z.string().optional().default(''),
    ZARINPAL_SANDBOX: z
      .union([z.boolean(), z.string()])
      .transform((value) => value !== false && value !== 'false')
      .default(true),
    API_PUBLIC_URL: z.string().default('http://localhost:3001'),
    APP_PUBLIC_URL: z.string().default('http://localhost:3000'),

    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, {
    message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different',
    path: ['JWT_REFRESH_SECRET'],
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return parsed.data;
}
