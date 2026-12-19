import { describe, expect, it } from '@jest/globals';
import contract from '../../../../contract/post.json' with { type: 'json' };
import type { Post } from './post';

// The API suite asserts this fixture against the live response; here it must fit the web type.
// `satisfies` on an imported value only catches missing or mistyped keys, so extra keys are
// caught by comparing against a literal, where `satisfies` also rejects unknown properties.
const fixture = contract satisfies Post;
const postShape = { id: 0, name: '', description: '', createdAt: '' } satisfies Post;

describe('Post contract', () => {
  it('[TC-WEB-11] contract/post.json satisfies Post and has exactly its keys', () => {
    expect(Object.keys(fixture).sort()).toEqual(Object.keys(postShape).sort());
  });
});
