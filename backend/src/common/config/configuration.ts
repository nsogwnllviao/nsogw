import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3001),
  apiPrefix: process.env.API_PREFIX ?? 'api/v1',
  corsOrigin:
    process.env.CORS_ORIGIN ?? 'http://localhost:3000,http://127.0.0.1:3000',
  databaseUrl: process.env.DATABASE_URL,
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    url: process.env.REDIS_URL ?? 'redis://localhost:6379',
  },
  minio: {
    endpoint: process.env.MINIO_ENDPOINT ?? 'localhost',
    port: Number(process.env.MINIO_API_PORT ?? 9000),
    bucket: process.env.MINIO_BUCKET ?? 'novis',
    accessKey: process.env.MINIO_ROOT_USER ?? 'novisminio',
    secretKey: process.env.MINIO_ROOT_PASSWORD,
    useSsl: process.env.MINIO_USE_SSL === 'true',
    publicEndpoint:
      process.env.MINIO_PUBLIC_ENDPOINT ||
      process.env.MINIO_ENDPOINT ||
      'localhost',
    publicPort: Number(
      process.env.MINIO_PUBLIC_PORT ?? process.env.MINIO_API_PORT ?? 9000,
    ),
    publicUseSsl: process.env.MINIO_PUBLIC_USE_SSL
      ? process.env.MINIO_PUBLIC_USE_SSL === 'true'
      : process.env.MINIO_USE_SSL === 'true',
    signedUrlTtlSeconds: 15 * 60,
  },
  ocr: {
    provider:
      process.env.OCR_PROVIDER ??
      (process.env.NODE_ENV === 'test' ? 'fake' : 'tesseract'),
    googleVisionApiKey: process.env.GOOGLE_VISION_API_KEY ?? '',
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  llm: {
    apiKey: process.env.LLM_API_KEY ?? '',
    baseUrl: process.env.LLM_BASE_URL ?? 'https://api.openai.com/v1',
    model: process.env.LLM_MODEL ?? 'gpt-4o-mini',
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 60_000),
  },
  billing: {
    provider: process.env.PAYMENT_PROVIDER ?? 'fake',
    apiPublicUrl: process.env.API_PUBLIC_URL ?? 'http://localhost:3001',
    appPublicUrl: process.env.APP_PUBLIC_URL ?? 'http://localhost:3000',
    zarinpal: {
      merchantId: process.env.ZARINPAL_MERCHANT_ID ?? '',
      sandbox:
        process.env.ZARINPAL_SANDBOX === undefined ||
        process.env.ZARINPAL_SANDBOX === ''
          ? process.env.NODE_ENV !== 'production'
          : process.env.ZARINPAL_SANDBOX === 'true',
    },
  },
  mail: {
    driver:
      process.env.MAIL_DRIVER ??
      (process.env.NODE_ENV === 'production' ? 'smtp' : 'console'),
    host: process.env.MAIL_HOST ?? '',
    port: Number(process.env.MAIL_PORT ?? 587),
    user: process.env.MAIL_USER ?? '',
    password: process.env.MAIL_PASSWORD ?? '',
    secure: process.env.MAIL_SECURE === 'true',
    from: process.env.MAIL_FROM ?? 'Novis <noreply@novis.app>',
    tlsServername: process.env.MAIL_TLS_SERVERNAME ?? '',
  },
  logLevel: process.env.LOG_LEVEL ?? 'info',
  sentry: {
    dsn: process.env.SENTRY_DSN ?? '',
    environment:
      process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
  },
}));
