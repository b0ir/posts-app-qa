import { describe, expect, it } from '@jest/globals';
import contract from '../../../../contract/post.json' with { type: 'json' };
import type { Post } from './post';

// The API suite asserts this fixture against the live response; here it must fit the web type.
const fixture = contract satisfies Post;

const POST_KEYS = [
  'createdAt',
  'description',
  'id',
  'name',
] as const satisfies readonly (keyof Post)[];
// Fails to compile if `Post` gains a key that POST_KEYS doesn't list.
const allKeysListed: Exclude<keyof Post, (typeof POST_KEYS)[number]> extends never ? true : never =
  true;

describe('Post contract', () => {
  it('[TC-WEB-11] contract/post.json satisfies Post and has exactly its keys', () => {
    expect(allKeysListed).toBe(true);
    expect(Object.keys(fixture).sort()).toEqual([...POST_KEYS]);
  });
});
