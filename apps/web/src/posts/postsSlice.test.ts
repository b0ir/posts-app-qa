import { beforeEach, describe, expect, it } from '@jest/globals';
import { createAppStore, type AppStore } from '../store';
import { fakePostsClient, makePost, type FakePostsClient } from '../test/fakes';
import { PostsClientError } from './postsClient';
import {
  createErrorCleared,
  createPost,
  deletePost,
  fetchPosts,
  filterApplied,
  initialPostsState,
  noticeDismissed,
} from './postsSlice';
import { selectVisiblePosts } from './selectors';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const older = makePost({ id: 1, name: 'Café de la mañana' });
const newer = makePost({ id: 2, name: 'POST 2', createdAt: '2026-12-19T10:00:00.000Z' });

let client: FakePostsClient;
let store: AppStore;

beforeEach(() => {
  client = fakePostsClient();
  store = createAppStore(client);
});

async function loadWith(posts: ReturnType<typeof makePost>[]) {
  client.list.mockResolvedValueOnce(posts);
  await store.dispatch(fetchPosts());
}

describe('postsSlice', () => {
  it('starts idle with no posts, no filter and nothing in flight', () => {
    expect(store.getState().posts).toEqual(initialPostsState);
    expect(initialPostsState).toEqual({
      items: [],
      status: 'idle',
      appliedFilter: '',
      createStatus: 'idle',
      createError: null,
      deletingId: null,
      notice: null,
    });
  });

  it('names its actions under posts/', () => {
    expect([fetchPosts.typePrefix, createPost.typePrefix, deletePost.typePrefix]).toEqual([
      'posts/fetch',
      'posts/create',
      'posts/delete',
    ]);
    expect(filterApplied.type).toBe('posts/filterApplied');
  });

  describe('fetchPosts', () => {
    it('[TC-WEB-01] calls the list endpoint once however often it is dispatched in a view load', async () => {
      const first = store.dispatch(fetchPosts());
      const second = store.dispatch(fetchPosts());
      await Promise.all([first, second]);
      expect(client.list).toHaveBeenCalledTimes(1);

      await store.dispatch(fetchPosts());
      expect(store.getState().posts.status).toBe('succeeded');
      expect(client.list).toHaveBeenCalledTimes(1);
    });

    it('[TC-WEB-01] is not retried after a failed load', async () => {
      client.list.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));
      await store.dispatch(fetchPosts());
      await store.dispatch(fetchPosts());

      expect(store.getState().posts.status).toBe('failed');
      expect(client.list).toHaveBeenCalledTimes(1);
    });

    it('[TC-WEB-03] goes loading, then succeeded with the posts in the order the API sent them', async () => {
      const pending = deferred<ReturnType<typeof makePost>[]>();
      client.list.mockReturnValueOnce(pending.promise);

      const done = store.dispatch(fetchPosts());
      expect(store.getState().posts.status).toBe('loading');

      pending.resolve([newer, older]);
      await done;
      expect(store.getState().posts.status).toBe('succeeded');
      expect(store.getState().posts.items).toEqual([newer, older]);
    });

    it('[TC-WEB-03] succeeds with an empty list', async () => {
      await loadWith([]);

      expect(store.getState().posts.status).toBe('succeeded');
      expect(store.getState().posts.items).toEqual([]);
    });

    it('[TC-WEB-03] goes failed when the request fails, keeping no posts', async () => {
      client.list.mockRejectedValueOnce(new Error('offline'));
      await store.dispatch(fetchPosts());

      expect(store.getState().posts.status).toBe('failed');
      expect(store.getState().posts.items).toEqual([]);
    });
  });

  describe('createPost', () => {
    const input = { name: 'Nuevo', description: 'Recién creado' };
    const created = makePost({ id: 3, ...input });

    it('[TC-WEB-04] is pending while in flight, then puts the returned post at the top', async () => {
      await loadWith([newer, older]);
      const pending = deferred<ReturnType<typeof makePost>>();
      client.create.mockReturnValueOnce(pending.promise);

      const done = store.dispatch(createPost(input));
      expect(store.getState().posts.createStatus).toBe('pending');

      pending.resolve(created);
      await done;
      expect(client.create).toHaveBeenCalledWith(input);
      expect(store.getState().posts.createStatus).toBe('idle');
      expect(store.getState().posts.items).toEqual([created, newer, older]);
    });

    it('[TC-WEB-04] keeps a post created while the list is still loading', async () => {
      const listing = deferred<ReturnType<typeof makePost>[]>();
      client.list.mockReturnValueOnce(listing.promise);
      client.create.mockResolvedValueOnce(created);

      const loading = store.dispatch(fetchPosts());
      await store.dispatch(createPost(input));
      listing.resolve([newer, older]);
      await loading;
      expect(store.getState().posts.items).toEqual([created, newer, older]);
    });

    it('[TC-WEB-04] does not duplicate a post created during loading that the list already has', async () => {
      const listing = deferred<ReturnType<typeof makePost>[]>();
      client.list.mockReturnValueOnce(listing.promise);
      client.create.mockResolvedValueOnce(created);

      const loading = store.dispatch(fetchPosts());
      await store.dispatch(createPost(input));
      listing.resolve([created, newer, older]);
      await loading;
      expect(store.getState().posts.items).toEqual([created, newer, older]);
    });

    it('[TC-WEB-04] sends one request when dispatched again while one is in flight', async () => {
      client.create.mockResolvedValue(created);
      await Promise.all([store.dispatch(createPost(input)), store.dispatch(createPost(input))]);

      expect(client.create).toHaveBeenCalledTimes(1);
      expect(store.getState().posts.items).toEqual([created]);
    });

    it('[TC-WEB-04] keeps the API messages of a 400 and leaves the list untouched', async () => {
      await loadWith([older]);
      const messages = ['name must be at most 100 characters'];
      client.create.mockRejectedValueOnce(new PostsClientError({ kind: 'validation', messages }));

      await store.dispatch(createPost(input));
      expect(store.getState().posts.createStatus).toBe('idle');
      expect(store.getState().posts.createError).toEqual({ kind: 'validation', messages });
      expect(store.getState().posts.items).toEqual([older]);
    });

    it('[TC-WEB-04] records a generic failure for network and server errors', async () => {
      client.create.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));
      await store.dispatch(createPost(input));
      expect(store.getState().posts.createError).toEqual({ kind: 'failed' });

      client.create.mockRejectedValueOnce(new TypeError('unexpected'));
      await store.dispatch(createPost(input));
      expect(store.getState().posts.createError).toEqual({ kind: 'failed' });
      expect(store.getState().posts.items).toEqual([]);
    });

    it('[TC-WEB-04] clears the previous error when a new attempt starts, and on request', async () => {
      client.create.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));
      await store.dispatch(createPost(input));
      const pending = deferred<ReturnType<typeof makePost>>();
      client.create.mockReturnValueOnce(pending.promise);

      const done = store.dispatch(createPost(input));
      expect(store.getState().posts.createError).toBeNull();
      pending.reject(new PostsClientError({ kind: 'failed' }));
      await done;

      store.dispatch(createErrorCleared());
      expect(store.getState().posts.createError).toBeNull();
    });

    it('[TC-WEB-05] keeps a created post that does not match the applied filter out of the visible list', async () => {
      await loadWith([older]);
      store.dispatch(filterApplied('cafe'));
      client.create.mockResolvedValueOnce(created);

      await store.dispatch(createPost(input));
      expect(store.getState().posts.items).toEqual([created, older]);
      expect(selectVisiblePosts(store.getState())).toEqual([older]);

      const matching = makePost({ id: 4, name: 'Otro CAFÉ' });
      client.create.mockResolvedValueOnce(matching);
      await store.dispatch(createPost({ name: matching.name, description: matching.description }));
      expect(selectVisiblePosts(store.getState())).toEqual([matching, older]);
    });
  });

  describe('deletePost', () => {
    it('[TC-WEB-06] marks the post as deleting while in flight, then removes it', async () => {
      await loadWith([newer, older]);
      const pending = deferred<ReturnType<typeof makePost>>();
      client.remove.mockReturnValueOnce(pending.promise);

      const done = store.dispatch(deletePost(newer.id));
      expect(store.getState().posts.deletingId).toBe(newer.id);

      pending.resolve(newer);
      await done;
      expect(client.remove).toHaveBeenCalledWith(newer.id);
      expect(store.getState().posts.deletingId).toBeNull();
      expect(store.getState().posts.items).toEqual([older]);
      expect(store.getState().posts.notice).toBeNull();
    });

    it('[TC-WEB-06] sends one request when dispatched again while one is in flight', async () => {
      await loadWith([newer, older]);
      client.remove.mockResolvedValue(newer);

      await Promise.all([
        store.dispatch(deletePost(newer.id)),
        store.dispatch(deletePost(older.id)),
      ]);
      expect(client.remove).toHaveBeenCalledTimes(1);
      expect(store.getState().posts.items).toEqual([older]);
    });

    it('[TC-WEB-06] removes the row and notes it no longer existed on a 404', async () => {
      await loadWith([newer, older]);
      client.remove.mockRejectedValueOnce(new PostsClientError({ kind: 'notFound' }));

      await store.dispatch(deletePost(older.id));
      expect(store.getState().posts.deletingId).toBeNull();
      expect(store.getState().posts.items).toEqual([newer]);
      expect(store.getState().posts.notice).toBe('alreadyDeleted');
    });

    it('[TC-WEB-06] keeps the row and notes the failure on a network or server error', async () => {
      await loadWith([newer, older]);
      client.remove.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));

      await store.dispatch(deletePost(older.id));
      expect(store.getState().posts.deletingId).toBeNull();
      expect(store.getState().posts.items).toEqual([newer, older]);
      expect(store.getState().posts.notice).toBe('deleteFailed');

      client.remove.mockRejectedValueOnce(
        new PostsClientError({ kind: 'validation', messages: ['id must be a positive integer'] }),
      );
      await store.dispatch(deletePost(older.id));
      expect(store.getState().posts.items).toEqual([newer, older]);
      expect(store.getState().posts.notice).toBe('deleteFailed');

      client.remove.mockRejectedValueOnce(new Error('unexpected'));
      await store.dispatch(deletePost(older.id));
      expect(store.getState().posts.items).toEqual([newer, older]);
      expect(store.getState().posts.notice).toBe('deleteFailed');
    });

    it('[TC-WEB-06] clears the notice when the next delete starts, and on request', async () => {
      await loadWith([newer, older]);
      client.remove.mockRejectedValueOnce(new PostsClientError({ kind: 'failed' }));
      await store.dispatch(deletePost(older.id));
      const pending = deferred<ReturnType<typeof makePost>>();
      client.remove.mockReturnValueOnce(pending.promise);

      const done = store.dispatch(deletePost(older.id));
      expect(store.getState().posts.notice).toBeNull();
      pending.reject(new PostsClientError({ kind: 'failed' }));
      await done;
      expect(store.getState().posts.notice).toBe('deleteFailed');

      store.dispatch(noticeDismissed());
      expect(store.getState().posts.notice).toBeNull();
    });
  });

  describe('filterApplied', () => {
    it('[TC-WEB-08] stores the trimmed term', () => {
      store.dispatch(filterApplied('  café  '));
      expect(store.getState().posts.appliedFilter).toBe('café');
    });
  });

  it('[TC-WEB-02] never calls the list endpoint again after creating, deleting or filtering', async () => {
    await loadWith([older]);
    const created = makePost({ id: 3, name: 'Nuevo' });
    client.create.mockResolvedValueOnce(created);
    client.remove.mockResolvedValueOnce(older);

    await store.dispatch(createPost({ name: created.name, description: created.description }));
    await store.dispatch(deletePost(older.id));
    store.dispatch(filterApplied('nuevo'));

    expect(client.list).toHaveBeenCalledTimes(1);
    expect(store.getState().posts.items).toEqual([created]);
  });
});
