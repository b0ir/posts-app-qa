import { expect, test } from '../support/fixtures';

test.describe('filtering by name, locally', { tag: '@REQ-11' }, () => {
  test('[TC-E2E-15] applies on Buscar or Enter, ignores case, accents and spaces, sends no request', async ({
    postsPage,
    postsRequests,
    api,
    runId,
  }) => {
    await api.create(`${runId} Café con leche`);
    await api.create(`${runId} Té verde`);
    await postsPage.goto();
    await expect(postsPage.row(`${runId} Té verde`)).toBeVisible();
    const own = () => postsPage.listedNames(runId);

    await postsPage.filterInput.fill(`  ${runId.toLowerCase()} CAFE  `);
    expect(await own()).toHaveLength(2);
    await postsPage.searchButton.click();
    await expect(postsPage.row(`${runId} Té verde`)).toBeHidden();
    expect(await own()).toEqual([`${runId} Café con leche`]);

    await postsPage.filterInput.fill('   ');
    await postsPage.filterInput.press('Enter');
    await expect(postsPage.row(`${runId} Té verde`)).toBeVisible();
    expect(await own()).toHaveLength(2);

    await postsPage.applyFilter(`${runId} chocolate`);
    await expect(postsPage.status(`Sin resultados para «${runId} chocolate»`)).toBeVisible();

    expect(postsRequests.lists).toBe(1);
    expect(postsRequests.total).toBe(1);
  });

  test('[TC-E2E-16] the filter input keeps at most 100 code points, an emoji counting as one', async ({
    postsPage,
  }) => {
    await postsPage.goto();

    await postsPage.filterInput.fill(`${'a'.repeat(99)}😀b`);

    await expect(postsPage.filterInput).toHaveValue(`${'a'.repeat(99)}😀`);
  });
});
