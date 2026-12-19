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

// Nest already copies a string response, or a string `message`, into exception.message;
// only a list of messages (class-validator's) needs reading from the response itself.
function toMessages(exception: HttpException): string[] {
  const { message } = exception.getResponse() as { message?: unknown };
  if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
    return message;
  }
  return [exception.message];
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
  return { statusCode, error: STATUS_CODES[statusCode] ?? 'Error', message: toMessages(exception) };
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = toErrorBody(exception);
    if (body.statusCode >= 500) {
      // For a 5xx raised on purpose (e.g. health's 503) the useful detail is its cause.
      this.logger.error(
        exception instanceof HttpException && exception.cause !== undefined
          ? exception.cause
          : exception,
      );
    }
    host.switchToHttp().getResponse<JsonResponse>().status(body.statusCode).json(body);
  }
}
