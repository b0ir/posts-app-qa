import {
  BadRequestException,
  HttpException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type ArgumentsHost,
} from '@nestjs/common';
import { ApiExceptionFilter, toErrorBody } from './api-exception.filter';

describe('toErrorBody', () => {
  it.each<[HttpException, number, string, string[]]>([
    [
      new BadRequestException(['a must be a string', 'b is required']),
      400,
      'Bad Request',
      ['a must be a string', 'b is required'],
    ],
    [new NotFoundException('post 9 not found'), 404, 'Not Found', ['post 9 not found']],
    [
      new ServiceUnavailableException('database unreachable'),
      503,
      'Service Unavailable',
      ['database unreachable'],
    ],
    [new HttpException('plain string response', 409), 409, 'Conflict', ['plain string response']],
    [
      new HttpException({ detail: 'no message field' }, 400),
      400,
      'Bad Request',
      ['Http Exception'],
    ],
    [new HttpException({ message: [1, 2] }, 400), 400, 'Bad Request', ['Http Exception']],
    [new HttpException({ message: ['ok', 2] }, 400), 400, 'Bad Request', ['Http Exception']],
    [new HttpException({ message: 'custom message' }, 400), 400, 'Bad Request', ['custom message']],
    [new HttpException('teapot', 418), 418, "I'm a Teapot", ['teapot']],
    [new HttpException('unknown status', 499), 499, 'Error', ['unknown status']],
  ])('[TC-API-08] normalises %p to one error shape', (exception, statusCode, error, message) => {
    expect(toErrorBody(exception)).toEqual({ statusCode, error, message });
  });

  it('[TC-API-08] answers anything that is not an HttpException with a generic 500, leaking nothing', () => {
    expect(toErrorBody(new Error('password=secret in a stack trace'))).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: ['Internal server error'],
    });
  });
});

describe('ApiExceptionFilter', () => {
  function hostCapturing(): { host: ArgumentsHost; status: jest.Mock; json: jest.Mock } {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;
    return { host, status, json };
  }

  it('[TC-API-08] writes the status code and the normalised body', () => {
    const { host, status, json } = hostCapturing();

    new ApiExceptionFilter().catch(new NotFoundException('post 9 not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      statusCode: 404,
      error: 'Not Found',
      message: ['post 9 not found'],
    });
  });

  it('logs server errors (the cause of a deliberate 5xx), never client errors', () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const unexpected = new Error('boom');
    const cause = new Error('connect ECONNREFUSED');

    new ApiExceptionFilter().catch(new NotFoundException(), hostCapturing().host);
    expect(log).not.toHaveBeenCalled();

    new ApiExceptionFilter().catch(unexpected, hostCapturing().host);
    expect(log).toHaveBeenLastCalledWith(unexpected);

    new ApiExceptionFilter().catch(
      new ServiceUnavailableException('database unreachable', { cause }),
      hostCapturing().host,
    );
    expect(log).toHaveBeenLastCalledWith(cause);

    const withoutCause = new ServiceUnavailableException('database unreachable');
    new ApiExceptionFilter().catch(withoutCause, hostCapturing().host);
    expect(log).toHaveBeenLastCalledWith(withoutCause);
    expect(log).toHaveBeenCalledTimes(3);
    log.mockRestore();
  });
});
