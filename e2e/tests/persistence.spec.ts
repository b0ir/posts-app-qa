import { expect, test } from '../support/fixtures';

test(
  '[TC-E2E-01] a post created in the UI is still listed after a reload',
  { tag: '@REQ-01' },
  async ({ postsPage, api, runId }) => {
    const name = `${runId} Persistente`;
    await postsPage.goto();

    await postsPage.createPost(name, 'Se guarda en PostgreSQL');
    await postsPage.reload();

    await expect(postsPage.row(name)).toBeVisible();
    expect((await api.list()).map((post) => post.name)).toContain(name);
  },
);
