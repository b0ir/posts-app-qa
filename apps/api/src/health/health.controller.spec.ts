import { ServiceUnavailableException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';

function controllerWith(queryRaw: jest.Mock): HealthController {
  return new HealthController({ $queryRaw: queryRaw } as unknown as PrismaService);
}

describe('HealthController', () => {
  it('[TC-API-01] reports ok after the database answers SELECT 1, and 503 when it does not', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ '?column?': 1 }]);

    await expect(controllerWith(queryRaw).check()).resolves.toEqual({ status: 'ok' });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect((queryRaw.mock.calls[0] as [TemplateStringsArray])[0].join('')).toBe('SELECT 1');

    const cause = new Error('connect ECONNREFUSED');
    const failing = controllerWith(jest.fn().mockRejectedValue(cause));
    await expect(failing.check()).rejects.toThrow(ServiceUnavailableException);
    await expect(failing.check()).rejects.toMatchObject({
      status: 503,
      message: 'database unreachable',
      cause,
    });
  });
});
