import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './env.schema.js';
import { appConfig } from './app.config.js';
import { dbConfig } from './db.config.js';
import { redisConfig } from './redis.config.js';
import { authConfig } from './auth.config.js';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Available in every module without re-importing
      cache: true,    // Caches process.env reads in memory for faster performance
      validate: validateEnv, // Runs Zod check at boot; crashes if invalid
      load: [appConfig, dbConfig, redisConfig, authConfig],
    }),
  ],
})
export class AppConfigModule {}
