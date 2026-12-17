import { registerAs } from '@nestjs/config';

export const dbConfig = registerAs('db', () => ({
  url: process.env.DATABASE_URL!,
  maxPoolSize: Number(process.env.DB_MAX_POOL_SIZE ?? 20),
}));