import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { Request } from 'express';
import { ClsService } from 'nestjs-cls';

@Catch() // Empty @Catch() intercepts ALL errors, not just HttpException
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly cls: ClsService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();

    const isHttpException = exception instanceof HttpException;
    const statusCode = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (isHttpException) {
      const response = exception.getResponse();
      if (typeof response === 'string') {
        message = response;
        error = exception.name;
      } else if (typeof response === 'object' && response !== null) {
        const resObj = response as Record<string, unknown>;
        message = (resObj.message as string | string[]) ?? exception.message;
        error = (resObj.error as string) ?? exception.name;
      }
    }

    const requestId = this.cls.getId();
    const path = httpAdapter.getRequestUrl(request) as string;

    // Log 5xx as errors with stack trace; 4xx as warnings to avoid noisy alerts
    if (statusCode >= 500) {
      this.logger.error(
        { err: exception, path, statusCode, requestId },
        'Unhandled server exception',
      );
    } else {
      this.logger.warn(
        { path, statusCode, message, requestId },
        'Client request failed',
      );
    }

    httpAdapter.reply(
      ctx.getResponse(),
      {
        success: false,
        statusCode,
        error,
        message,
        requestId,
        path,
        timestamp: new Date().toISOString(),
      },
      statusCode,
    );
  }
}