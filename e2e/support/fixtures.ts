import { randomUUID } from 'node:crypto';
import { test as base, expect, type APIRequestContext, type Request } from '@playwright/test';
import { isListRequest, PostsPage } from './posts-page';

export interface Post {
  id: number;
  name: string;
  description: string;
  createdAt: string;
}

// Seeds and removes posts through the API. Every name carries the test's run id, so a test only
// ever looks at its own rows and the database is never truncated.
export class PostsApi {
  constructor(
    private readonly request: APIRequestContext,
    private readonly runId: string,
  ) {}

  async create(name: string, description = 'Descripción de prueba'): Promise<Post> {
    // Without the run id, teardown would not find the post and it would stay in the database.
    expect(name).toContain(this.runId);
    const response = await this.request.post('/api/posts', { data: { name, description } });
    expect(response.status()).toBe(201);
    return (await response.json()) as Post;
  }

  async remove(id: number) {
    const response = await this.request.delete(`/api/posts/${String(id)}`);
    expect(response.status()).toBe(200);
  }

  async list(): Promise<Post[]> {
    const response = await this.request.get('/api/posts');
    expect(response.status()).toBe(200);
    return (await response.json()) as Post[];
  }

  // Deletes every post this test created, through the UI or the API.
  async removeOwn() {
    const own = (await this.list()).filter((post) => post.name.includes(this.runId));
    for (const post of own) {
      const response = await this.request.delete(`/api/posts/${String(post.id)}`);
      expect([200, 404]).toContain(response.status());
    }
  }
}

// Requests the page sends to the posts endpoints, recorded from before the first navigation.
export class PostsRequests {
  private readonly sent: Request[] = [];

  record(request: Request) {
    if (new URL(request.url()).pathname.startsWith('/api/posts')) {
      this.sent.push(request);
    }
  }

  get lists() {
    return this.sent.filter(isListRequest).length;
  }

  count(method: 'POST' | 'DELETE') {
    return this.sent.filter((request) => request.method() === method).length;
  }

  get total() {
    return this.sent.length;
  }
}

interface Fixtures {
  runId: string;
  api: PostsApi;
  postsPage: PostsPage;
  postsRequests: PostsRequests;
}

export const test = base.extend<Fixtures>({
  runId: async ({}, use) => {
    await use(`E2E-${randomUUID().slice(0, 8)}`);
  },
  // Automatic, so a test that only creates posts through the UI still cleans them up.
  api: [
    async ({ request, runId }, use) => {
      const api = new PostsApi(request, runId);
      await use(api);
      await api.removeOwn();
    },
    { auto: true },
  ],
  postsRequests: async ({ page }, use) => {
    const requests = new PostsRequests();
    page.on('request', (request) => {
      requests.record(request);
    });
    await use(requests);
  },
  postsPage: async ({ page }, use) => {
    await use(new PostsPage(page));
  },
});

export { expect } from '@playwright/test';

// A promise the test resolves itself, to hold a routed response for as long as it needs.
export function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
