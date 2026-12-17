import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  type HealthIndicatorResult,
  MemoryHealthIndicator,
  MongooseHealthIndicator,
} from '@nestjs/terminus';
import { TenantRedisService } from '../providers/cache-provider/tenant-redis.service.js';

@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly memory: MemoryHealthIndicator,
    private readonly mongoose: MongooseHealthIndicator,
    private readonly redis: TenantRedisService,
  ) {}

  @Get('live')
  live() {
    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.memory.checkHeap('memory_heap', 512 * 1024 * 1024),
      () => this.mongoose.pingCheck('mongodb', { timeout: 2_000 }),
      async (): Promise<HealthIndicatorResult> => {
        const pong = await this.redis.ping();
        if (pong !== 'PONG') {
          throw new Error('Redis ping failed');
        }
        return { redis: { status: 'up' } };
      },
    ]);
  }
}