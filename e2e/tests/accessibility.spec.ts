import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';

// Serious and critical axe findings on the page as it is now.
async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.help}`);
}

// Moves focus with the keyboard only until `target` has it. Safari's default Tab skips buttons
// (Option+Tab reaches every control), and Playwright's WebKit keeps that default.
async function tabTo(
  page: Page,
  target: Locator,
  { isWebKit, backwards = false }: { isWebKit: boolean; backwards?: boolean },
) {
  const key = `${isWebKit ? 'Alt+' : ''}${backwards ? 'Shift+' : ''}Tab`;
  for (let presses = 0; presses < 30; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

test.describe('accessibility', { tag: '@REQ-12' }, () => {
  test('[TC-E2E-17] axe finds no serious or critical problems, with posts and with the dialog open', async ({
    page,
    postsPage,
    api,
    runId,
  }) => {
    await api.create(`${runId} Accesible`, 'Revisado con axe');
    await postsPage.goto();
    await expect(postsPage.row(`${runId} Accesible`)).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);

    await postsPage.deleteButton(`${runId} Accesible`).click();
    await expect(postsPage.dialog).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('[TC-E2E-18] filter, create, delete and confirm with the keyboard alone', async ({
    page,
    postsPage,
    api,
    runId,
    browserName,
  }) => {
    const isWebKit = browserName === 'webkit';
    await api.create(`${runId} Queda`, 'Se conserva');
    await postsPage.goto();

    await tabTo(page, postsPage.filterInput, { isWebKit });
    await page.keyboard.type(runId);
    await page.keyboard.press('Enter');
    await expect(postsPage.row(`${runId} Queda`)).toBeVisible();
    expect(await postsPage.listedNames(runId)).toEqual([`${runId} Queda`]);

    await tabTo(page, postsPage.nameInput, { isWebKit });
    await page.keyboard.type(`${runId} Con teclado`);
    await page.keyboard.press('Tab');
    await page.keyboard.type('Creado sin mouse');
    await page.keyboard.press('Enter');
    await expect(postsPage.row(`${runId} Con teclado`)).toBeVisible();

    const rowButton = postsPage.deleteButton(`${runId} Con teclado`);
    await tabTo(page, rowButton, { isWebKit, backwards: true });
    await page.keyboard.press('Enter');
    await expect(postsPage.cancelButton).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(postsPage.dialog).toBeHidden();
    await expect(rowButton).toBeFocused();

    await page.keyboard.press('Enter');
    await tabTo(page, postsPage.confirmButton, { isWebKit });
    await page.keyboard.press('Enter');

    await expect(postsPage.row(`${runId} Con teclado`)).toBeHidden();
    await expect(postsPage.deleteButton(`${runId} Queda`)).toBeFocused();
  });
});
