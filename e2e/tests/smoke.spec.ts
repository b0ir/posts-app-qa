import { expect, test } from '../support/fixtures';

test('the page loads and the API is reachable through the web origin', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Posts' })).toBeVisible();

  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});
