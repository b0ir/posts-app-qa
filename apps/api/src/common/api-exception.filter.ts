import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import type { ErrorBody } from './error-body';

interface JsonResponse {
  status(code: number): { json(body: unknown): void };
}

function toMessages(response: string | object, fallback: string): string[] {
  const message =
    typeof response === 'string' ? response : (response as { message?: unknown }).message;
  if (typeof message === 'string') {
    return [message];
  }
  if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
    return message;
  }
  return [fallback];
}

export function toErrorBody(exception: unknown): ErrorBody {
  if (!(exception instanceof HttpException)) {
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: ['Internal server error'],
    };
  }
  const statusCode = exception.getStatus();
  return {
    statusCode,
    error: STATUS_CODES[statusCode] ?? 'Error',
    message: toMessages(exception.getResponse(), exception.message),
  };
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = toErrorBody(exception);
    if (!(exception instanceof HttpException)) {
      this.logger.error(exception);
    }
    host.switchToHttp().getResponse<JsonResponse>().status(body.statusCode).json(body);
  }
}
