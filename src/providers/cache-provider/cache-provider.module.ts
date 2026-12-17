import { Global, Module } from '@nestjs/common';
import { TenantRedisService } from './tenant-redis.service.js';

@Global()
@Module({
  providers: [TenantRedisService],
  exports: [TenantRedisService],
})
export class CacheProviderModule {}