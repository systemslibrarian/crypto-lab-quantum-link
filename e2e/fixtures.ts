import { test as base, expect, type Page } from '@playwright/test';
import { boot, watchPageErrors } from './gate';
import { configureBatch, completeBatch, openStage, numeric } from './actions';
export * from './actions';

export const test = base.extend<{ browserErrors: string[] }>({
  browserErrors: [async ({ page }, use) => {
    const errors = watchPageErrors(page);
    await use(errors);
    expect(errors, 'No uncaught page errors or console errors').toEqual([]);
  }, { auto: true }],
});

export { expect };

export async function visit(page: Page): Promise<void> {
  await boot(page, 'dark');
}

export async function preparePad(page: Page, navigate = true): Promise<void> {
  if (navigate) await visit(page);
  await configureBatch(page, { cap: 32768, n: 7372, k: 7372, seed: 'qa-positive-finite-key' });
  await completeBatch(page);
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-button')).toBeEnabled();
  await page.locator('#reconcile-button').click();
  await openStage(page, 'key');
  await expect(page.locator('#distill-button')).toBeEnabled();
  await page.locator('#distill-button').click();
  await expect(page.locator('#distill-button')).toBeDisabled();
  await openStage(page, 'message');
  await expect.poll(() => numeric(page, '#key-balance')).toBeGreaterThanOrEqual(88);
  await expect(page.locator('#send-message')).toBeEnabled();
}

