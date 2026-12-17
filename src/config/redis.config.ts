import { registerAs } from '@nestjs/config';

export const redisConfig = registerAs('redis', () => ({
  enabled: process.env.REDIS_ENABLED === 'true',
  cacheUrl: process.env.REDIS_CACHE_URL!,
  queueUrl: process.env.REDIS_QUEUE_URL!,
}));