export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  logLevel: process.env.LOG_LEVEL ?? 'debug',
  database: {
    url: process.env.DATABASE_URL,
    directUrl: process.env.DIRECT_URL,
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  },
  cors: {
    origins: Array.from(
      new Set(
        [process.env.CORS_ORIGINS, process.env.FRONTEND_URL, process.env.ADMIN_URL]
          .filter((origin): origin is string => Boolean(origin && origin.trim()))
          .flatMap((origin) => origin.split(',').map((item) => item.trim().replace(/\/+$/, '')))
          .filter(Boolean),
      ),
    ),
  },
  r2: {
    accountId: process.env.R2_ACCOUNT_ID ?? '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
    bucketName: process.env.R2_BUCKET_NAME ?? 'manoc-assets',
    privateBucketName: process.env.R2_PRIVATE_BUCKET_NAME ?? '',
    privateAccessKeyId: process.env.R2_PRIVATE_ACCESS_KEY_ID ?? '',
    privateSecretAccessKey: process.env.R2_PRIVATE_SECRET_ACCESS_KEY ?? '',
    publicBaseUrl: process.env.R2_PUBLIC_BASE_URL ?? '',
  },
});
