import { readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { nonCamelCaseKeys, startApp, truncatePosts, type TestApp } from './support';

const contract = JSON.parse(
  readFileSync(path.resolve(__dirname, '../../../contract/post.json'), 'utf8'),
) as Record<string, unknown>;

function shapeOf(value: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, typeof field]));
}

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('camelCase JSON contract', () => {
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

  it('[TC-API-22] every JSON key in every response is camelCase', async () => {
    const api = () => request(current.server);
    const created = await api().post('/api/posts').send({ name: 'n', description: 'd' });
    const { id } = created.body as { id: number };
    const responses = [
      created,
      await api().get('/api/posts'),
      await api().post('/api/posts').send({}),
      await api().delete('/api/posts/abc'),
      await api().delete(`/api/posts/${String(id)}`),
      await api().delete(`/api/posts/${String(id)}`),
      await api().get('/api/health'),
    ];

    expect(responses.map((response) => response.status)).toEqual([
      201, 200, 400, 400, 200, 404, 200,
    ]);
    expect(nonCamelCaseKeys(responses.map((response) => response.body as unknown))).toEqual([]);
    expect(JSON.stringify(created.body)).toContain('"createdAt"');
    expect(JSON.stringify(created.body)).not.toContain('created_at');
  });

  it('[TC-API-23] the live post matches contract/post.json: same keys, same value types', async () => {
    const created = await request(current.server)
      .post('/api/posts')
      .send({ name: 'n', description: 'd' });
    const [listed] = (await request(current.server).get('/api/posts')).body as Record<
      string,
      unknown
    >[];

    for (const post of [created.body as Record<string, unknown>, listed ?? {}]) {
      expect(Object.keys(post).sort()).toEqual(Object.keys(contract).sort());
      expect(shapeOf(post)).toEqual(shapeOf(contract));
      expect(post.createdAt).toMatch(ISO_UTC);
    }
    expect(contract.createdAt).toMatch(ISO_UTC);
  });
});

describe('nonCamelCaseKeys', () => {
  it('finds snake_case and PascalCase keys at any depth', () => {
    const body: unknown = JSON.parse(
      '[{"createdAt":1,"nested":{"created_at":2,"Name":[{"ok":1,"bad_key":3}]}}]',
    );

    expect(nonCamelCaseKeys(body)).toEqual(['created_at', 'Name', 'bad_key']);
  });
});
