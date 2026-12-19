import { PrismaPg } from '@prisma/adapter-pg';
import { createPrismaAdapter, PrismaService } from './prisma.service';

describe('createPrismaAdapter', () => {
  it('fails loudly when DATABASE_URL is missing', () => {
    expect(() => createPrismaAdapter(undefined)).toThrow('DATABASE_URL is not set');
    expect(() => createPrismaAdapter('')).toThrow('DATABASE_URL is not set');
  });

  it('builds a pg adapter for the given connection string, giving up on a connection after 5 s', () => {
    const adapter = createPrismaAdapter('postgresql://user:pass@localhost:5432/db');

    expect(adapter).toBeInstanceOf(PrismaPg);
    expect((adapter as unknown as { config: unknown }).config).toEqual({
      connectionString: 'postgresql://user:pass@localhost:5432/db',
      connectionTimeoutMillis: 5000,
    });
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
