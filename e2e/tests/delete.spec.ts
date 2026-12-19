import { deferred, expect, test } from '../support/fixtures';

test.describe('deleting a post', { tag: '@REQ-10' }, () => {
  test('[TC-E2E-12] the confirm dialog is modal and closes with no request on Cancelar, Esc or the backdrop', async ({
    page,
    postsPage,
    postsRequests,
    api,
    runId,
  }) => {
    const name = `${runId} Se queda`;
    await api.create(name);
    await postsPage.goto();
    const rowButton = postsPage.deleteButton(name);

    await rowButton.click();
    await expect(postsPage.dialog).toHaveAccessibleName(`¿Eliminar el post «${name}»?`);
    await expect(postsPage.cancelButton).toBeFocused();
    // showModal() makes the rest of the page inert: it cannot take focus.
    await postsPage.filterInput.focus();
    await expect(postsPage.filterInput).not.toBeFocused();
    await postsPage.cancelButton.click();
    await expect(postsPage.dialog).toBeHidden();
    await expect(rowButton).toBeFocused();

    await rowButton.click();
    await page.keyboard.press('Escape');
    await expect(postsPage.dialog).toBeHidden();
    await expect(rowButton).toBeFocused();

    await rowButton.click();
    await expect(postsPage.cancelButton).toBeFocused();
    await page.mouse.click(5, 5);
    await expect(postsPage.dialog).toBeHidden();
    await expect(rowButton).toBeFocused();

    await expect(postsPage.row(name)).toBeVisible();
    expect(postsRequests.count('DELETE')).toBe(0);
  });

  test('[TC-E2E-13] confirming sends one DELETE, removes the row and focuses the next row', async ({
    page,
    postsPage,
    postsRequests,
    api,
    runId,
  }) => {
    await api.create(`${runId} Tercero`);
    await api.create(`${runId} Segundo`);
    await api.create(`${runId} Primero`);
    const held = deferred();
    await page.route('**/api/posts/*', async (route) => {
      await held.promise;
      await route.fallback();
    });
    await postsPage.goto();
    // Only this test's rows, so the next row is known even with other tests running.
    await postsPage.applyFilter(runId);

    await postsPage.deleteButton(`${runId} Segundo`).click();
    await postsPage.confirmButton.dblclick();
    await expect(postsPage.confirmButton).toBeDisabled();
    held.resolve();

    await expect(postsPage.dialog).toBeHidden();
    await expect(postsPage.row(`${runId} Segundo`)).toBeHidden();
    await expect(postsPage.deleteButton(`${runId} Tercero`)).toBeFocused();
    expect(postsRequests.count('DELETE')).toBe(1);
    expect((await api.list()).map((post) => post.name)).not.toContain(`${runId} Segundo`);
  });

  test('[TC-E2E-14] a failed delete keeps the row; a post already gone is removed with a notice', async ({
    page,
    postsPage,
    api,
    runId,
  }) => {
    await api.create(`${runId} Falla`);
    const gone = await api.create(`${runId} Ya no existe`);
    await page.route('**/api/posts/*', async (route) => {
      await (new URL(route.request().url()).pathname === `/api/posts/${String(gone.id)}`
        ? route.fallback()
        : route.fulfill({ status: 500, json: { statusCode: 500 } }));
    });
    await postsPage.goto();

    await postsPage.deleteButton(`${runId} Falla`).click();
    await postsPage.confirmButton.click();
    await expect(postsPage.alert('No se pudo eliminar el post')).toBeVisible();
    await expect(postsPage.dialog).toBeHidden();
    await expect(postsPage.row(`${runId} Falla`)).toBeVisible();

    await api.remove(gone.id);
    await postsPage.deleteButton(`${runId} Ya no existe`).click();
    await postsPage.confirmButton.click();
    await expect(postsPage.status('El post ya no existía')).toBeVisible();
    await expect(postsPage.row(`${runId} Ya no existe`)).toBeHidden();
  });
});
