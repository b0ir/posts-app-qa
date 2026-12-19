import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

export interface TestApp {
  app: INestApplication;
  server: Server;
  prisma: PrismaService;
}

export async function startApp(prismaOverride?: unknown): Promise<TestApp> {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  if (prismaOverride !== undefined) {
    builder.overrideProvider(PrismaService).useValue(prismaOverride);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  app.useLogger(false);
  configureApp(app);
  await app.init();
  return { app, server: app.getHttpServer() as Server, prisma: app.get(PrismaService) };
}

export async function truncatePosts(prisma: PrismaService): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE posts RESTART IDENTITY`;
}

const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;

export function nonCamelCaseKeys(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(nonCamelCaseKeys);
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, nested]) => [
      ...(CAMEL_CASE.test(key) ? [] : [key]),
      ...nonCamelCaseKeys(nested),
    ]);
  }
  return [];
}
