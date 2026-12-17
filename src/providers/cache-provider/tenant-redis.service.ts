import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { Redis } from 'ioredis';
import { ClsService } from 'nestjs-cls';
import { redisConfig } from '../../config/redis.config.js';

interface MemoryEntry {
  value: string;
  expiresAt?: number;
}

@Injectable()
export class TenantRedisService implements OnModuleDestroy {
  private readonly logger = new Logger(TenantRedisService.name);
  private readonly client: Redis | null = null;
  private readonly memoryStore = new Map<string, MemoryEntry>();

  constructor(
    @Inject(redisConfig.KEY)
    config: ConfigType<typeof redisConfig>,
    private readonly cls: ClsService,
  ) {
    if (!config.enabled) {
      this.logger.warn(
        'REDIS_ENABLED=false — using in-memory cache fallback (dev only)',
      );
      return;
    }

    this.client = new Redis(config.cacheUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
    });

    this.client.on('ready', () => {
      this.logger.log('Redis cache connected');
    });
    this.client.on('error', (err: Error) => {
      this.logger.error({ err }, 'Redis cache error');
    });
  }

  /** Builds a strict tenant-scoped key: t:{tenantId}:{key} */
  private scopeKey(key: string): string {
    const tenantId = this.cls.get<string>('tenantId');
    if (!tenantId) {
      throw new Error(
        `Attempted tenant-scoped Redis access ("${key}") without an active tenantId`,
      );
    }
    return `t:${tenantId}:${key}`;
  }

  // --- Internal Get/Set Helpers (Switches between Redis and Map) ---

  private async rawGet(fullKey: string): Promise<string | null> {
    if (this.client) {
      return this.client.get(fullKey);
    }
    const entry = this.memoryStore.get(fullKey);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.memoryStore.delete(fullKey);
      return null;
    }
    return entry.value;
  }

  private async rawSet(
    fullKey: string,
    value: string,
    ttlSeconds?: number,
  ): Promise<void> {
    if (this.client) {
      if (ttlSeconds) {
        await this.client.set(fullKey, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(fullKey, value);
      }
      return;
    }
    this.memoryStore.set(fullKey, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined,
    });
  }

  private async rawDel(fullKey: string): Promise<void> {
    if (this.client) {
      await this.client.del(fullKey);
      return;
    }
    this.memoryStore.delete(fullKey);
  }

  // --- Tenant-Scoped Methods ---

  async get(key: string): Promise<string | null> {
    return this.rawGet(this.scopeKey(key));
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    return this.rawSet(this.scopeKey(key), value, ttlSeconds);
  }

  async del(key: string): Promise<void> {
    return this.rawDel(this.scopeKey(key));
  }

  // --- Platform-Level Methods ---

  async getPlatform(key: string): Promise<string | null> {
    return this.rawGet(`platform:${key}`);
  }

  async setPlatform(
    key: string,
    value: string,
    ttlSeconds?: number,
  ): Promise<void> {
    return this.rawSet(`platform:${key}`, value, ttlSeconds);
  }

  async ping(): Promise<string> {
    if (!this.client) return 'PONG';
    return this.client.ping();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.logger.log('Redis cache connection closed');
    } else {
      this.memoryStore.clear();
    }
  }
}