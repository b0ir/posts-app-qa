import { expect, test } from '../support/fixtures';

test.describe('the list endpoint is called once per page load', { tag: '@REQ-07' }, () => {
  test('[TC-E2E-04] one GET on load, none after creating, filtering and deleting', async ({
    postsPage,
    postsRequests,
    runId,
  }) => {
    const name = `${runId} Una sola carga`;
    await postsPage.goto();
    expect(postsRequests.lists).toBe(1);

    await postsPage.createPost(name, 'Sin volver a pedir la lista');
    await postsPage.applyFilter(runId);
    await expect(postsPage.row(name)).toBeVisible();
    await postsPage.deleteButton(name).click();
    await postsPage.confirmButton.click();
    await expect(postsPage.row(name)).toBeHidden();

    expect(postsRequests.count('POST')).toBe(1);
    expect(postsRequests.count('DELETE')).toBe(1);
    expect(postsRequests.lists).toBe(1);
  });

  test('[TC-E2E-05] a full reload sends exactly one new GET', async ({
    postsPage,
    postsRequests,
  }) => {
    await postsPage.goto();
    await postsPage.reload();
    await postsPage.reload();

    expect(postsRequests.lists).toBe(3);
  });
});
