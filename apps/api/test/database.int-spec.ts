import request from 'supertest';
import { createPrismaAdapter } from '../src/prisma/prisma.service';
import { PrismaClient } from '../src/generated/prisma/client';
import { startApp, truncatePosts, type TestApp } from './support';

describe('Persistence in PostgreSQL', () => {
  let current: TestApp;

  beforeEach(async () => {
    current = await startApp();
    await truncatePosts(current.prisma);
  });

  afterEach(async () => {
    await current.app.close();
  });

  it('[TC-API-09] migrations create the posts table with snake_case columns on an empty database', async () => {
    const columns = await current.prisma.$queryRaw<
      { column: string; type: string; length: number | null }[]
    >`
      SELECT column_name AS column, data_type AS type, character_maximum_length AS length
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'posts'
      ORDER BY ordinal_position`;

    expect(columns).toEqual([
      { column: 'id', type: 'integer', length: null },
      { column: 'name', type: 'character varying', length: 100 },
      { column: 'description', type: 'character varying', length: 500 },
      { column: 'created_at', type: 'timestamp with time zone', length: null },
    ]);
  });

  it('[TC-API-10] a created post is still listed after the API process restarts', async () => {
    const created = await request(current.server)
      .post('/api/posts')
      .send({ name: 'Persistente', description: 'd' });
    expect(created.status).toBe(201);
    await current.app.close();

    current = await startApp();
    const listed = await request(current.server).get('/api/posts');

    expect(listed.body).toEqual([created.body]);
  });

  it('[TC-API-11] GET /api/health answers 200 ok when the database is reachable', async () => {
    const response = await request(current.server).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('[TC-API-11] GET /api/health answers 503 in the error shape when the database is unreachable', async () => {
    const unreachable = new PrismaClient({
      adapter: createPrismaAdapter('postgresql://posts:posts@127.0.0.1:1/posts_test'),
    });
    const down = await startApp(unreachable);
    try {
      const response = await request(down.server).get('/api/health');

      expect(response.status).toBe(503);
      expect(response.body).toEqual({
        statusCode: 503,
        error: 'Service Unavailable',
        message: ['database unreachable'],
      });
    } finally {
      await down.app.close();
      await unreachable.$disconnect();
    }
  });

  it('serves routes only under the /api prefix', async () => {
    const response = await request(current.server).get('/health');

    expect(response.status).toBe(404);
  });

  it('answers unknown /api routes with a 404 in the error shape', async () => {
    const response = await request(current.server).get('/api/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: ['Cannot GET /api/unknown'],
    });
  });
});
