import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { makePost } from '../test/fakes';
import { createHttpPostsClient, PostsClientError, type PostsClientFailure } from './postsClient';

type FetchMock = jest.MockedFunction<typeof fetch>;

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

function unreadableResponse(status: number): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.reject(new SyntaxError('Unexpected token <')),
  } as Response;
}

function clientReturning(response: Response) {
  const fetchFn: FetchMock = jest.fn<typeof fetch>().mockResolvedValue(response);
  return { fetchFn, client: createHttpPostsClient(fetchFn) };
}

async function failureOf(request: Promise<unknown>): Promise<PostsClientFailure> {
  const error = await request.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(PostsClientError);
  return (error as PostsClientError).failure;
}

const post = makePost();

describe('postsClient', () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('[TC-WEB-10] lists posts with GET /api/posts', async () => {
    const { fetchFn, client } = clientReturning(jsonResponse(200, [post]));

    await expect(client.list()).resolves.toEqual([post]);
    expect(fetchFn).toHaveBeenCalledWith('/api/posts', undefined);
  });

  it('[TC-WEB-10] creates a post with a JSON POST /api/posts and returns the created post', async () => {
    const { fetchFn, client } = clientReturning(jsonResponse(201, post));

    await expect(
      client.create({ name: post.name, description: post.description }),
    ).resolves.toEqual(post);
    expect(fetchFn).toHaveBeenCalledWith('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: post.name, description: post.description }),
    });
  });

  it('[TC-WEB-10] deletes a post with DELETE /api/posts/:id and returns the deleted post', async () => {
    const { fetchFn, client } = clientReturning(jsonResponse(200, post));

    await expect(client.remove(12)).resolves.toEqual(post);
    expect(fetchFn).toHaveBeenCalledWith('/api/posts/12', { method: 'DELETE' });
  });

  it('[TC-WEB-10] maps a 400 to a validation failure carrying the API messages', async () => {
    const messages = ['name must not be empty', 'description must be at most 500 characters'];
    const { client } = clientReturning(
      jsonResponse(400, { statusCode: 400, error: 'Bad Request', message: messages }),
    );

    await expect(failureOf(client.create({ name: '', description: '' }))).resolves.toEqual({
      kind: 'validation',
      messages,
    });
  });

  it('[TC-WEB-10] maps a 400 with a single string message to a validation failure', async () => {
    const { client } = clientReturning(
      jsonResponse(400, { message: 'Unexpected token } in JSON' }),
    );
    await expect(failureOf(client.create(post))).resolves.toEqual({
      kind: 'validation',
      messages: ['Unexpected token } in JSON'],
    });
  });

  it('[TC-WEB-10] maps a 400 with no message to a generic failure', async () => {
    for (const body of [null, {}, { message: [] }, { message: 42 }]) {
      const { client } = clientReturning(jsonResponse(400, body));
      await expect(failureOf(client.create(post))).resolves.toEqual({ kind: 'failed' });
    }
  });

  it('[TC-WEB-10] maps a 404 to notFound', async () => {
    const { client } = clientReturning(
      jsonResponse(404, { statusCode: 404, error: 'Not Found', message: ['post 12 not found'] }),
    );

    await expect(failureOf(client.remove(12))).resolves.toEqual({ kind: 'notFound' });
  });

  it('[TC-WEB-10] maps server errors to a generic failure', async () => {
    for (const status of [500, 503, 409]) {
      const { client } = clientReturning(
        jsonResponse(status, { message: ['Internal server error'] }),
      );
      await expect(failureOf(client.list())).resolves.toEqual({ kind: 'failed' });
    }
  });

  it('[TC-WEB-10] maps a network error to a generic failure', async () => {
    const fetchFn = jest.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));
    const client = createHttpPostsClient(fetchFn);

    await expect(failureOf(client.list())).resolves.toEqual({ kind: 'failed' });
  });

  it('[TC-WEB-10] maps a body that is not JSON to a generic failure', async () => {
    const { client } = clientReturning(unreadableResponse(200));
    await expect(failureOf(client.list())).resolves.toEqual({ kind: 'failed' });

    const proxyError = clientReturning(unreadableResponse(400));
    await expect(failureOf(proxyError.client.create(post))).resolves.toEqual({ kind: 'failed' });
  });

  it('names the failure kind in the error message', () => {
    const error = new PostsClientError({ kind: 'notFound' });
    expect(error.name).toBe('PostsClientError');
    expect(error.message).toBe('Posts request failed: notFound');
  });

  it('[TC-WEB-10] uses the global fetch by default, called through globalThis', async () => {
    const globalFetch = jest.fn<typeof fetch>().mockResolvedValue(jsonResponse(200, []));
    globalThis.fetch = globalFetch;

    await expect(createHttpPostsClient().list()).resolves.toEqual([]);
    expect(globalFetch).toHaveBeenCalledWith('/api/posts', undefined);
  });
});
