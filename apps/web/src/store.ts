import { configureStore } from '@reduxjs/toolkit';
import type { PostsClient } from './posts/postsClient';
import { postsSlice } from './posts/postsSlice';

export function createAppStore(client: PostsClient) {
  return configureStore({
    reducer: { posts: postsSlice.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: client } }),
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
