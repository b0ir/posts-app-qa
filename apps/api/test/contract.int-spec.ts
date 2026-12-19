import { readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { startApp, truncatePosts, type TestApp } from './support';

const contract = JSON.parse(
  readFileSync(path.resolve(__dirname, '../../../contract/post.json'), 'utf8'),
) as Record<string, unknown>;

function shapeOf(value: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, typeof field]));
}

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('JSON contract', () => {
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

  it('[TC-API-22] the live post matches contract/post.json: same keys, same value types', async () => {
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
