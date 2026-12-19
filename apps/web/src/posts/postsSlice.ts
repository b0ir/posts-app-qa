import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { NewPost, Post } from './post';
import { PostsClientError, type PostsClient, type PostsClientFailure } from './postsClient';

export type LoadStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export type CreateError = { kind: 'validation'; messages: string[] } | { kind: 'failed' };

export type DeleteNotice = 'deleteFailed' | 'alreadyDeleted';

export interface PostsState {
  items: Post[];
  status: LoadStatus;
  appliedFilter: string;
  createStatus: 'idle' | 'pending';
  createError: CreateError | null;
  deletingId: number | null;
  notice: DeleteNotice | null;
}

export const initialPostsState: PostsState = {
  items: [],
  status: 'idle',
  appliedFilter: '',
  createStatus: 'idle',
  createError: null,
  deletingId: null,
  notice: null,
};

const createPostsThunk = createAsyncThunk.withTypes<{
  state: { posts: PostsState };
  extra: PostsClient;
  rejectValue: PostsClientFailure;
}>();

function failureOf(error: unknown): PostsClientFailure {
  return error instanceof PostsClientError ? error.failure : { kind: 'failed' };
}

// The list endpoint is called once per view load: only the first dispatch from `idle` runs.
// Its pending action is dispatched synchronously, so StrictMode's second effect run is a no-op.
export const fetchPosts = createPostsThunk(
  'posts/fetch',
  async (_: undefined, { extra: client }) => client.list(),
  { condition: (_, { getState }) => getState().posts.status === 'idle' },
);

export const createPost = createPostsThunk(
  'posts/create',
  async (post: NewPost, { extra: client, rejectWithValue }) => {
    try {
      return await client.create(post);
    } catch (error) {
      return rejectWithValue(failureOf(error));
    }
  },
  { condition: (_, { getState }) => getState().posts.createStatus === 'idle' },
);

export const deletePost = createPostsThunk(
  'posts/delete',
  async (id: number, { extra: client, rejectWithValue }) => {
    try {
      return await client.remove(id);
    } catch (error) {
      return rejectWithValue(failureOf(error));
    }
  },
  { condition: (_, { getState }) => getState().posts.deletingId === null },
);

function withoutPost(items: Post[], id: number): Post[] {
  return items.filter((post) => post.id !== id);
}

export const postsSlice = createSlice({
  name: 'posts',
  initialState: initialPostsState,
  reducers: {
    filterApplied(state, action: PayloadAction<string>) {
      state.appliedFilter = action.payload.trim();
    },
    createErrorCleared(state) {
      state.createError = null;
    },
    noticeDismissed(state) {
      state.notice = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPosts.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchPosts.fulfilled, (state, action) => {
        state.status = 'succeeded';
        // A post created while the list was loading may be missing from this older snapshot.
        const listedIds = new Set(action.payload.map((post) => post.id));
        state.items = [...state.items.filter((post) => !listedIds.has(post.id)), ...action.payload];
      })
      .addCase(fetchPosts.rejected, (state) => {
        state.status = 'failed';
      })
      .addCase(createPost.pending, (state) => {
        state.createStatus = 'pending';
        state.createError = null;
      })
      .addCase(createPost.fulfilled, (state, action) => {
        state.createStatus = 'idle';
        state.items.unshift(action.payload);
      })
      .addCase(createPost.rejected, (state, action) => {
        state.createStatus = 'idle';
        state.createError =
          action.payload?.kind === 'validation' ? action.payload : { kind: 'failed' };
      })
      .addCase(deletePost.pending, (state, action) => {
        state.deletingId = action.meta.arg;
        state.notice = null;
      })
      .addCase(deletePost.fulfilled, (state, action) => {
        state.deletingId = null;
        state.items = withoutPost(state.items, action.meta.arg);
      })
      .addCase(deletePost.rejected, (state, action) => {
        state.deletingId = null;
        if (action.payload?.kind === 'notFound') {
          state.items = withoutPost(state.items, action.meta.arg);
          state.notice = 'alreadyDeleted';
        } else {
          state.notice = 'deleteFailed';
        }
      });
  },
});

export const { filterApplied, createErrorCleared, noticeDismissed } = postsSlice.actions;
