import request from 'supertest';
import { startApp, truncatePosts, type TestApp } from './support';

const emoji = '😀';

describe('Posts API', () => {
  let current: TestApp;

  beforeAll(async () => {
    current = await startApp();
  });

  beforeEach(async () => {
    await truncatePosts(current.prisma);
  });

  afterAll(async () => {
    await current.app.close();
  });

  const api = () => request(current.server);
  const storedCount = () => current.prisma.post.count();

  describe('POST /api/posts', () => {
    it('[TC-API-12] answers 201 with the created post, a new id and createdAt, and stores it', async () => {
      const before = Date.now();
      const response = await api()
        .post('/api/posts')
        .send({ name: 'POST 1', description: 'Hola, ¿cómo estás?' });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.any(Number) as number,
        name: 'POST 1',
        description: 'Hola, ¿cómo estás?',
        createdAt: expect.any(String) as string,
      });
      const body = response.body as { id: number; createdAt: string };
      expect(body.id).toBeGreaterThan(0);
      expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt);
      expect(new Date(body.createdAt).getTime()).toBeGreaterThanOrEqual(before - 1000);
      expect(await current.prisma.post.findUnique({ where: { id: body.id } })).toMatchObject({
        name: 'POST 1',
      });
    });

    it('[TC-API-13] trims leading and trailing whitespace before storing', async () => {
      const response = await api()
        .post('/api/posts')
        .send({ name: '  POST 1 \t', description: '\n Hola  ' });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ name: 'POST 1', description: 'Hola' });
      expect(await current.prisma.post.findFirst()).toMatchObject({
        name: 'POST 1',
        description: 'Hola',
      });
    });

    it('[TC-API-14] creates two posts with the same name', async () => {
      const first = await api().post('/api/posts').send({ name: 'POST 2', description: 'a' });
      const second = await api().post('/api/posts').send({ name: 'POST 2', description: 'b' });

      expect([first.status, second.status]).toEqual([201, 201]);
      expect((first.body as { id: number }).id).not.toBe((second.body as { id: number }).id);
      expect(await storedCount()).toBe(2);
    });
  });

  describe('GET /api/posts', () => {
    it('[TC-API-15] answers 200 with [] on an empty database and with every post, unpaginated, otherwise', async () => {
      const empty = await api().get('/api/posts');
      expect(empty.status).toBe(200);
      expect(empty.body).toEqual([]);

      await current.prisma.post.createMany({
        data: Array.from({ length: 150 }, (_, index) => ({
          name: `post ${String(index)}`,
          description: 'd',
        })),
      });
      const full = await api().get('/api/posts');

      expect(full.status).toBe(200);
      expect(full.body).toHaveLength(150);
    });

    it('[TC-API-16] orders by createdAt descending, ties by id descending', async () => {
      const tie = new Date('2026-12-18T12:00:00.000Z');
      await current.prisma.post.createMany({
        data: [
          { name: 'tie, lower id', description: 'd', createdAt: tie },
          { name: 'oldest', description: 'd', createdAt: new Date('2026-12-18T11:00:00.000Z') },
          { name: 'tie, higher id', description: 'd', createdAt: tie },
          { name: 'newest', description: 'd', createdAt: new Date('2026-12-18T13:00:00.000Z') },
        ],
      });

      const response = await api().get('/api/posts');

      expect((response.body as { name: string }[]).map((post) => post.name)).toEqual([
        'newest',
        'tie, higher id',
        'tie, lower id',
        'oldest',
      ]);
    });
  });

  describe('DELETE /api/posts/:id', () => {
    it('[TC-API-17] answers 200 with the deleted post, which is then gone from the list', async () => {
      const created = await api().post('/api/posts').send({ name: 'borrar', description: 'd' });
      const kept = await api().post('/api/posts').send({ name: 'mantener', description: 'd' });
      const { id } = created.body as { id: number };

      const response = await api().delete(`/api/posts/${String(id)}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(created.body);
      expect((await api().get('/api/posts')).body).toEqual([kept.body]);
    });

    it('[TC-API-18] answers 404 in the error shape when no post has that id', async () => {
      const response = await api().delete('/api/posts/2147483647');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        statusCode: 404,
        error: 'Not Found',
        message: ['post 2147483647 not found'],
      });
    });

    it('[TC-API-18] answers 404 when the post was already deleted', async () => {
      const created = await api().post('/api/posts').send({ name: 'una vez', description: 'd' });
      const path = `/api/posts/${String((created.body as { id: number }).id)}`;

      expect((await api().delete(path)).status).toBe(200);
      expect((await api().delete(path)).status).toBe(404);
    });

    it.each(['abc', '1.5', '0', '-1', '2147483648', '01', '0x10', '1e3', '99999999999999999999'])(
      '[TC-API-19] answers 400, never 500, for id %j',
      async (id) => {
        await api().post('/api/posts').send({ name: 'n', description: 'd' });

        const response = await api().delete(`/api/posts/${id}`);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
          statusCode: 400,
          error: 'Bad Request',
          message: ['id must be an integer between 1 and 2147483647'],
        });
        expect(await storedCount()).toBe(1);
      },
    );
  });

  describe('validation', () => {
    it.each([
      [{}, ['name is required', 'description is required']],
      [{ name: '   ', description: 'd' }, ['name must not be empty']],
      [{ name: 'n', description: '' }, ['description must not be empty']],
      [{ name: 5, description: false }, ['name must be a string', 'description must be a string']],
      [{ name: 'n', description: 'd', id: 9 }, ['property id should not exist']],
      [
        { name: 'n', description: 'd', createdAt: '2020-01-01' },
        ['property createdAt should not exist'],
      ],
      [
        { name: 'a'.repeat(101), description: 'd'.repeat(501) },
        ['name must be at most 100 characters', 'description must be at most 500 characters'],
      ],
    ])(
      '[TC-API-20] answers 400 for %j with one message per violated rule and stores nothing',
      async (body, messages) => {
        const response = await api().post('/api/posts').send(body);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ statusCode: 400, error: 'Bad Request', message: messages });
        expect(await storedCount()).toBe(0);
      },
    );

    it('[TC-API-20] answers 400 in the error shape for a malformed JSON body', async () => {
      const response = await api()
        .post('/api/posts')
        .set('content-type', 'application/json')
        .send('{"name":');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
        message: [expect.any(String)],
      });
      expect(await storedCount()).toBe(0);
    });

    it.each([
      ['a 100-character name', { name: 'a'.repeat(100), description: 'd' }],
      ['a 500-character description', { name: 'n', description: 'd'.repeat(500) }],
      [
        'a 100-code-point name ending in an emoji',
        { name: 'a'.repeat(99) + emoji, description: 'd' },
      ],
      ['accents and emoji', { name: 'Café ñandú', description: `¿Cómo estás? ${emoji}` }],
    ])('[TC-API-21] stores %s exactly', async (_label, body) => {
      const response = await api().post('/api/posts').send(body);

      expect(response.status).toBe(201);
      expect(await current.prisma.post.findFirst()).toMatchObject(body);
    });

    it.each([
      [
        'a 101-character name',
        { name: 'a'.repeat(101), description: 'd' },
        'name must be at most 100 characters',
      ],
      [
        'a 501-character description',
        { name: 'n', description: 'd'.repeat(501) },
        'description must be at most 500 characters',
      ],
      [
        '101 code points ending in U+FE0F',
        { name: 'a'.repeat(100) + '\uFE0F', description: 'd' },
        'name must be at most 100 characters',
      ],
      ['a whitespace-only name', { name: ' \t\n ', description: 'd' }, 'name must not be empty'],
      [
        'a NUL character, which PostgreSQL text cannot store',
        { name: 'a\u0000b', description: 'd' },
        'name must not contain NUL characters',
      ],
      [
        'a NUL character in the description',
        { name: 'n', description: '\u0000' },
        'description must not contain NUL characters',
      ],
    ])(
      '[TC-API-21] rejects %s with a 400, never a database error',
      async (_label, body, message) => {
        const response = await api().post('/api/posts').send(body);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
          statusCode: 400,
          error: 'Bad Request',
          message: [message],
        });
        expect(await storedCount()).toBe(0);
      },
    );
  });
});
