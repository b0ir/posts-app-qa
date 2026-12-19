import type { NewPost, Post } from './post';

export type PostsClientFailure =
  { kind: 'validation'; messages: string[] } | { kind: 'notFound' } | { kind: 'failed' };

export class PostsClientError extends Error {
  constructor(readonly failure: PostsClientFailure) {
    super(`Posts request failed: ${failure.kind}`);
    this.name = 'PostsClientError';
  }
}

export interface PostsClient {
  list(): Promise<Post[]>;
  create(post: NewPost): Promise<Post>;
  remove(id: number): Promise<Post>;
}

const POSTS_URL = '/api/posts';

async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new PostsClientError({ kind: 'failed' });
  }
}

function validationMessages(body: unknown): string[] {
  const message = (body as { message?: unknown } | null)?.message;
  if (typeof message === 'string') {
    return [message];
  }
  return Array.isArray(message) ? message.map(String) : [];
}

async function failureOf(response: Response): Promise<PostsClientFailure> {
  if (response.status === 400) {
    const messages = validationMessages(await readJson(response));
    // Without a message to show, a 400 is reported like any other failed request.
    return messages.length > 0 ? { kind: 'validation', messages } : { kind: 'failed' };
  }
  if (response.status === 404) {
    return { kind: 'notFound' };
  }
  return { kind: 'failed' };
}

// Called through globalThis: a detached `fetch` reference throws "Illegal invocation" in browsers.
const browserFetch: typeof fetch = (input, init) => globalThis.fetch(input, init);

export function createHttpPostsClient(fetchFn: typeof fetch = browserFetch): PostsClient {
  async function request<T>(url: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await fetchFn(url, init);
    } catch {
      throw new PostsClientError({ kind: 'failed' });
    }
    if (!response.ok) {
      throw new PostsClientError(await failureOf(response));
    }
    return (await readJson(response)) as T;
  }

  return {
    list: () => request<Post[]>(POSTS_URL),
    create: (post) =>
      request<Post>(POSTS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(post),
      }),
    remove: (id) => request<Post>(`${POSTS_URL}/${String(id)}`, { method: 'DELETE' }),
  };
}
