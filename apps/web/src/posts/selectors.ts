import { createSelector } from '@reduxjs/toolkit';
import { normalize } from './normalize';
import type { PostsState } from './postsSlice';

interface StateWithPosts {
  posts: PostsState;
}

export const selectPosts = (state: StateWithPosts) => state.posts.items;
export const selectAppliedFilter = (state: StateWithPosts) => state.posts.appliedFilter;

// Local filter over the store: no request is ever sent for it.
export const selectVisiblePosts = createSelector(
  [selectPosts, selectAppliedFilter],
  (posts, term) => {
    // An empty term is contained in every name, so it shows every post.
    const needle = normalize(term);
    return posts.filter((post) => normalize(post.name).includes(needle));
  },
);
