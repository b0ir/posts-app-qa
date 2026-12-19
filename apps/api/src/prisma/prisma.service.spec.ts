import { PrismaPg } from '@prisma/adapter-pg';
import { createPrismaAdapter, PrismaService } from './prisma.service';

describe('createPrismaAdapter', () => {
  it('fails loudly when DATABASE_URL is missing', () => {
    expect(() => createPrismaAdapter(undefined)).toThrow('DATABASE_URL is not set');
    expect(() => createPrismaAdapter('')).toThrow('DATABASE_URL is not set');
  });

  it('builds a pg adapter for the given connection string', () => {
    expect(createPrismaAdapter('postgresql://user:pass@localhost:5432/db')).toBeInstanceOf(
      PrismaPg,
    );
  });
});

describe('PrismaService', () => {
  const originalUrl = process.env.DATABASE_URL;

  afterEach(() => {
    process.env.DATABASE_URL = originalUrl;
  });

  it('reads DATABASE_URL when it is built, without connecting', () => {
    delete process.env.DATABASE_URL;
    expect(() => new PrismaService()).toThrow('DATABASE_URL is not set');

    process.env.DATABASE_URL = 'postgresql://user:pass@127.0.0.1:1/db';
    expect(() => new PrismaService()).not.toThrow();
  });

  it('disconnects when the Nest module is destroyed', async () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@127.0.0.1:1/db';
    const service = new PrismaService();
    const disconnect = jest.spyOn(service, '$disconnect').mockResolvedValue();

    await service.onModuleDestroy();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
