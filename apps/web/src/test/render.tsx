import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { Provider } from 'react-redux';
import { App } from '../App';
import type { Post } from '../posts/post';
import { createAppStore } from '../store';
import { fakePostsClient } from './fakes';

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// The real App and store over a fake client, under StrictMode as in main.tsx.
// `list` is what the list endpoint answers: posts, or a pending/failing promise.
export function renderApp(list: Post[] | Promise<Post[]> = [], { strictMode = true } = {}) {
  const client = fakePostsClient();
  client.list.mockReturnValue(Array.isArray(list) ? Promise.resolve(list) : list);
  const store = createAppStore(client);
  const user = userEvent.setup();
  const app = (
    <Provider store={store}>
      <App />
    </Provider>
  );
  const view = render(strictMode ? <StrictMode>{app}</StrictMode> : app);
  return { client, store, user, ...view };
}
