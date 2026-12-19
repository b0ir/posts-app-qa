import { deferred, expect, test } from '../support/fixtures';

test.describe('the list and its states', { tag: '@REQ-09' }, () => {
  test('[TC-E2E-10] shows the loading, empty and failed states', async ({ page, postsPage }) => {
    const held = deferred();
    await page.route('**/api/posts', async (route) => {
      await held.promise;
      await route.fulfill({ json: [] });
    });
    await page.goto('/');
    await expect(postsPage.status('Cargando posts…')).toBeVisible();
    held.resolve();
    await expect(postsPage.status('Aún no hay posts')).toBeVisible();
    await expect(postsPage.status('Cargando posts…')).toBeHidden();

    await page.unroute('**/api/posts');
    await page.route('**/api/posts', (route) => route.fulfill({ status: 500, json: {} }));
    await postsPage.reload();
    await expect(postsPage.listRegion.getByRole('alert')).toHaveText(
      'No se pudieron cargar los posts. Recarga la página.',
    );
  });

  test('[TC-E2E-11] shows Filtro, Lista and Formulario in order, posts newest first', async ({
    page,
    postsPage,
    api,
    runId,
  }) => {
    await api.create(`${runId} Antiguo`, 'Primero en crearse');
    await api.create(`${runId} Reciente`, 'Último en crearse');

    await postsPage.goto();

    await expect(page.getByRole('region')).toHaveCount(3);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'Filtro',
      'Lista',
      'Formulario',
    ]);
    await expect(postsPage.listRegion.getByRole('columnheader')).toHaveText([
      'Nombre',
      'Descripción',
      'Acción',
    ]);
    await expect(postsPage.row(`${runId} Reciente`)).toContainText('Último en crearse');
    expect(await postsPage.listedNames(runId)).toEqual([`${runId} Reciente`, `${runId} Antiguo`]);
  });
});
