import { Module } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { ClsService } from 'nestjs-cls';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import { appConfig } from '../../config/app.config.js';

@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      inject: [appConfig.KEY, ClsService],
      useFactory: (config: ConfigType<typeof appConfig>, cls: ClsService) => ({
        pinoHttp: {
          level: config.isProduction ? 'info' : 'debug',
          // 1. Skip logging noisy health-check pings
          autoLogging: {
            ignore: (req) => req.url?.startsWith('/health') ?? false,
          },
          // 2. Log only the fields you actually need instead of dumping 20+ headers
          serializers: {
            req: (req) => ({
              method: req.method,
              url: req.url,
              ip: req.remoteAddress,
            }),
            res: (res) => ({
              statusCode: res.statusCode,
            }),
          },
          customProps: () => ({
            requestId: cls.getId(),
            tenantId: cls.get<string>('tenantId') ?? 'platform',
          }),
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              '*.password',
              '*.token',
              '*.secret',
            ],
            censor: '[REDACTED]',
          },
          transport: config.isProduction
            ? undefined
            : {
                target: 'pino-pretty',
                options: {
                  colorize: true,
                  singleLine: true,
                },
              },
        },
      }),
    }),
  ],
  exports: [PinoLoggerModule],
})
export class LoggerProviderModule {}
