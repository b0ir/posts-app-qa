import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse } from '@nestjs/swagger';
import { ErrorBodyDto } from '../common/error-body';
import { PrismaService } from '../prisma/prisma.service';

export interface HealthStatus {
  status: 'ok';
}

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) { }

  @Get()
  @ApiOkResponse({ description: 'The API and its database are reachable' })
  @ApiServiceUnavailableResponse({ type: ErrorBodyDto })
  async check(): Promise<HealthStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error: unknown) {
      throw new ServiceUnavailableException('database unreachable', { cause: error });
    }
    return { status: 'ok' };
  }
}
