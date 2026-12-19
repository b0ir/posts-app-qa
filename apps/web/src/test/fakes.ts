import { jest } from '@jest/globals';
import type { Post } from '../posts/post';
import type { PostsClient } from '../posts/postsClient';

export function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 1,
    name: 'POST 1',
    description: 'Hola, ¿cómo estás?',
    createdAt: '2026-12-18T21:00:00.000Z',
    ...overrides,
  };
}

export interface FakePostsClient extends PostsClient {
  list: jest.MockedFunction<PostsClient['list']>;
  create: jest.MockedFunction<PostsClient['create']>;
  remove: jest.MockedFunction<PostsClient['remove']>;
}

export function fakePostsClient(): FakePostsClient {
  return {
    list: jest.fn<PostsClient['list']>().mockResolvedValue([]),
    create: jest.fn<PostsClient['create']>(),
    remove: jest.fn<PostsClient['remove']>(),
  };
}
