import type { Route } from '@playwright/test';
import { deferred, expect, test } from '../support/fixtures';

test.describe('creating a post', { tag: '@REQ-08' }, () => {
  test('[TC-E2E-06] Crear or Enter adds the post at the top and clears the form', async ({
    postsPage,
    runId,
  }) => {
    await postsPage.goto();

    await postsPage.createPost(`${runId} Con clic`, 'Creado con Crear');
    await expect(postsPage.nameInput).toHaveValue('');
    await expect(postsPage.descriptionInput).toHaveValue('');

    await postsPage.fillPost(`${runId} Con Enter`, 'Creado con Enter');
    await postsPage.descriptionInput.press('Enter');
    await expect(postsPage.row(`${runId} Con Enter`)).toBeVisible();
    await expect(postsPage.nameInput).toHaveValue('');

    const firstRow = postsPage.listRegion.getByRole('row').nth(1);
    await expect(firstRow.getByRole('cell').first()).toHaveText(`${runId} Con Enter`);
    expect(await postsPage.listedNames(runId)).toEqual([`${runId} Con Enter`, `${runId} Con clic`]);
  });

  test('[TC-E2E-07] a double click on Crear sends one request while Crear is disabled', async ({
    page,
    postsPage,
    postsRequests,
    runId,
  }) => {
    const held = deferred();
    await page.route('**/api/posts', async (route) => {
      if (route.request().method() === 'POST') {
        await held.promise;
      }
      await route.fallback();
    });
    await postsPage.goto();

    await postsPage.fillPost(`${runId} Doble clic`, 'Un solo POST');
    await postsPage.createButton.dblclick();
    await expect(postsPage.createButton).toBeDisabled();
    held.resolve();

    await expect(postsPage.row(`${runId} Doble clic`)).toBeVisible();
    await expect(postsPage.createButton).toBeEnabled();
    expect(postsRequests.count('POST')).toBe(1);
  });

  const failures: { kind: string; answer: (route: Route) => Promise<void>; message: string }[] = [
    {
      kind: 'a 400',
      answer: (route) =>
        route.fulfill({
          status: 400,
          json: {
            statusCode: 400,
            error: 'Bad Request',
            message: ['name must be at most 100 characters'],
          },
        }),
      message: 'El servidor rechazó el post:name must be at most 100 characters',
    },
    {
      kind: 'a 500',
      answer: (route) => route.fulfill({ status: 500, json: { statusCode: 500 } }),
      message: 'No se pudo crear el post',
    },
    {
      kind: 'a network error',
      answer: (route) => route.abort('failed'),
      message: 'No se pudo crear el post',
    },
  ];

  for (const { kind, answer, message } of failures) {
    test(`[TC-E2E-08] ${kind} on create shows the error and keeps the values`, async ({
      page,
      postsPage,
      runId,
    }) => {
      const name = `${runId} Con error`;
      await page.route('**/api/posts', async (route) => {
        await (route.request().method() === 'POST' ? answer(route) : route.fallback());
      });
      await postsPage.goto();
      await postsPage.fillPost(name, 'Se conserva');

      await postsPage.createButton.click();

      await expect(postsPage.formRegion.getByRole('alert')).toHaveText(message);
      await expect(postsPage.nameInput).toHaveValue(name);
      await expect(postsPage.descriptionInput).toHaveValue('Se conserva');
      await expect(postsPage.row(name)).toBeHidden();
    });
  }

  test(
    '[TC-E2E-09] with a filter applied, a new post is shown only if it matches',
    {
      tag: '@REQ-11',
    },
    async ({ postsPage, api, runId }) => {
      await postsPage.goto();
      await postsPage.applyFilter(`${runId} café`);

      await postsPage.createPost(`${runId} Café nuevo`, 'Coincide con el filtro');
      await postsPage.fillPost(`${runId} Té nuevo`, 'No coincide');
      await postsPage.createButton.click();
      await expect(postsPage.nameInput).toHaveValue('');

      await expect(postsPage.row(`${runId} Té nuevo`)).toBeHidden();
      expect((await api.list()).map((post) => post.name)).toContain(`${runId} Té nuevo`);
    },
  );
});
