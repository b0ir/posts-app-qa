import { expect, test } from '../support/fixtures';

test.describe('validation in the form', { tag: '@REQ-05' }, () => {
  test('[TC-E2E-02] an empty or too long name shows an inline message and sends nothing', async ({
    postsPage,
    postsRequests,
  }) => {
    await postsPage.goto();

    await postsPage.createButton.click();
    await expect(postsPage.formRegion.getByText('El nombre es obligatorio')).toBeVisible();
    await expect(postsPage.nameInput).toHaveAttribute('aria-invalid', 'true');
    await expect(postsPage.nameInput).toBeFocused();

    await postsPage.fillPost(`${'a'.repeat(100)}😀`, 'Descripción válida');
    await postsPage.createButton.click();
    await expect(
      postsPage.formRegion.getByText('El nombre no puede superar los 100 caracteres'),
    ).toBeVisible();
    await expect(postsPage.nameInput).toHaveAttribute('aria-invalid', 'true');

    expect(postsRequests.count('POST')).toBe(0);
  });

  test('[TC-E2E-03] a name of exactly 100 code points ending in an emoji is accepted end to end', async ({
    postsPage,
    api,
    runId,
  }) => {
    const prefix = `${runId} `;
    const name = `${prefix}${'a'.repeat(99 - prefix.length)}😀`;
    // eslint-disable-next-line @typescript-eslint/no-misused-spread -- counting code points on purpose
    expect([...name]).toHaveLength(100);
    await postsPage.goto();

    await postsPage.createPost(name, 'Límite exacto');

    expect((await api.list()).map((post) => post.name)).toContain(name);
  });
});
