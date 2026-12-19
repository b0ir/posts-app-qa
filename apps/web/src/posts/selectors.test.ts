import { describe, expect, it } from '@jest/globals';
import { makePost } from '../test/fakes';
import { normalize } from './normalize';
import { initialPostsState, type PostsState } from './postsSlice';
import { selectAppliedFilter, selectPosts, selectVisiblePosts } from './selectors';

const cafe = makePost({ id: 1, name: 'Café de la mañana' });
const post2 = makePost({ id: 2, name: 'POST 2' });
const otherPost2 = makePost({ id: 3, name: 'post 2 bis' });
const all = [otherPost2, post2, cafe];

function stateWith(overrides: Partial<PostsState>) {
  return { posts: { ...initialPostsState, items: all, ...overrides } };
}

describe('normalize', () => {
  it('[TC-WEB-07] drops accents, lowercases and trims', () => {
    expect(normalize('  Café ')).toBe('cafe');
    expect(normalize('ÑANDÚ')).toBe('nandu');
    expect(normalize('Pingüino')).toBe('pinguino');
    expect(normalize('POST 2')).toBe('post 2');
  });
});

describe('selectors', () => {
  it('[TC-WEB-08] shows every post when the filter is empty or only whitespace', () => {
    expect(selectVisiblePosts(stateWith({ appliedFilter: '' }))).toEqual(all);
    expect(selectVisiblePosts(stateWith({ appliedFilter: '   ' }))).toEqual(all);
  });

  it('[TC-WEB-08] matches names containing the term, ignoring accents and case', () => {
    expect(selectVisiblePosts(stateWith({ appliedFilter: 'cafe' }))).toEqual([cafe]);
    expect(selectVisiblePosts(stateWith({ appliedFilter: 'MAÑANA' }))).toEqual([cafe]);
    expect(selectVisiblePosts(stateWith({ appliedFilter: 'post 2' }))).toEqual([otherPost2, post2]);
    expect(selectVisiblePosts(stateWith({ appliedFilter: '  CAFE  ' }))).toEqual([cafe]);
  });

  it('[TC-WEB-08] returns no posts when nothing matches', () => {
    expect(selectVisiblePosts(stateWith({ appliedFilter: 'zzz' }))).toEqual([]);
  });

  it('[TC-WEB-08] matches on the name only, not the description', () => {
    const state = stateWith({ items: [makePost({ name: 'Uno', description: 'cafe' })] });
    expect(selectVisiblePosts({ posts: { ...state.posts, appliedFilter: 'cafe' } })).toEqual([]);
  });

  it('[TC-WEB-08] returns the same array while posts and filter are unchanged', () => {
    const state = stateWith({ appliedFilter: 'post' });
    const first = selectVisiblePosts(state);
    const unrelatedChange = { posts: { ...state.posts, notice: 'deleteFailed' as const } };
    expect(selectVisiblePosts(unrelatedChange)).toBe(first);
  });

  it('reads the posts and the applied filter', () => {
    const state = stateWith({ appliedFilter: 'cafe' });
    expect(selectPosts(state)).toBe(all);
    expect(selectAppliedFilter(state)).toBe('cafe');
  });
});
