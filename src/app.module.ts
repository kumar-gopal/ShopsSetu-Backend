import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';
import { AppConfigModule } from './config/config.module.js';
import { LoggerProviderModule } from './providers/logger-provider/logger.module.js';
import { HealthModule } from './health/health.module.js';
import { APP_FILTER } from '@nestjs/core';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter.js';
import { DatabaseModule } from './database/database.module.js';
import { CacheProviderModule } from './providers/cache-provider/cache-provider.module.js';

@Module({
  imports: [
    AppConfigModule,
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: (req) =>
          (req.headers['x-request-id'] as string) || randomUUID(),
      },
    }),
    LoggerProviderModule,
    DatabaseModule,
    CacheProviderModule,
    HealthModule

  ],
  providers : [
    {
      provide : APP_FILTER,
      useClass : GlobalExceptionFilter
    }
  ]
})
export class AppModule {}
