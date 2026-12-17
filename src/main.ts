import { Logger } from 'nestjs-pino';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { appConfig } from './config/app.config.js';

async function bootstrap() {
  // Typed as NestExpressApplication so we can access Express settings like 'trust proxy'
  const app = await NestFactory.create<NestExpressApplication>(AppModule,{ bufferLogs: true });
  const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  // Logger Pino
  const logger = app.get(Logger);
  app.useLogger(logger);
  // 1. Trust reverse proxy (Nginx / Cloudflare / AWS ALB)
  app.set('trust proxy', 1);

  // 2. Security HTTP headers
  app.use(helmet());

  // 3. CORS (Baseline for now; later upgraded to Redis-backed dynamic domains)
  app.enableCors({
    origin: config.isProduction ? false : true,
    credentials: true,
  });

  // 4. Global route prefix & API versioning -> /api/v1/...
  app.setGlobalPrefix('api', {
    exclude: ['health/live', 'health/ready'],
  });
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // 5. Global input validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // 6. Graceful shutdown (drains active requests & closes DB/Redis on SIGTERM)
  app.enableShutdownHooks();

  const server = await app.listen(config.port);

  // 7. Load balancer timeout alignment (prevents random 502 Bad Gateway errors)
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  logger.log(`Shops-Setu Backend running on http://localhost:${config.port}/api/v1 (${config.nodeEnv})`);
}

bootstrap();