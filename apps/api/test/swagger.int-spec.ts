import request from 'supertest';
import { startApp, type TestApp } from './support';

describe('Swagger', () => {
  let current: TestApp;

  beforeAll(async () => {
    current = await startApp();
  });

  afterAll(async () => {
    await current.app.close();
  });

  it('serves the OpenAPI document with the three posts routes and their responses', async () => {
    const response = await request(current.server).get('/api/docs-json');

    expect(response.status).toBe(200);
    const paths = (
      response.body as { paths: Record<string, Record<string, { responses: object }>> }
    ).paths;
    expect(Object.keys(paths['/api/posts'] ?? {}).sort()).toEqual(['get', 'post']);
    expect(Object.keys(paths['/api/posts/{id}'] ?? {})).toEqual(['delete']);
    expect(Object.keys(paths['/api/posts']?.post?.responses ?? {}).sort()).toEqual(['201', '400']);
    expect(Object.keys(paths['/api/posts/{id}']?.delete?.responses ?? {}).sort()).toEqual([
      '200',
      '400',
      '404',
    ]);
  });

  it('serves the Swagger UI at /api/docs', async () => {
    const response = await request(current.server).get('/api/docs/');

    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
  });
});
