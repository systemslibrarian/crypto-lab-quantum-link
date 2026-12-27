import { expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export type Stage = 'photon' | 'experiment' | 'evidence' | 'reconcile' | 'key' | 'eve' | 'message' | 'challenge';
export const STAGES: Stage[] = ['photon', 'experiment', 'evidence', 'reconcile', 'key', 'eve', 'message', 'challenge'];
export const stagePanel = (stage: Stage): string => stage === 'challenge' ? '#challenge' : '#panel-' + stage;
export const stageHash = (stage: Stage): string => stage === 'challenge' ? '#challenge' : '#panel-' + stage;

export async function openStage(page: Page, stage: Stage): Promise<void> {
  await page.locator('#tab-' + stage).click();
  await expect(page.locator('#tab-' + stage)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator(stagePanel(stage))).toBeVisible();
}

export async function numeric(page: Page, selector: string): Promise<number> {
  const text = (await page.locator(selector).innerText()).trim();
  expect(text, selector + ' must display an integer').toMatch(/\d/);
  return Number(text.replace(/[^\d]/g, ''));
}

/** Reach normal channel settings through the native range keyboard controls. */
export async function setPercent(page: Page, selector: string, value: number): Promise<void> {
  const input = page.locator(selector);
  await input.focus();
  await input.press('Home');
  const step = Number(await input.getAttribute('step') ?? '1');
  const minimum = Number(await input.getAttribute('min') ?? '0');
  const count = (value - minimum) / step;
  expect(Number.isInteger(count), selector + ' target must align with its native step').toBe(true);
  for (let i = 0; i < count; i++) await input.press('ArrowRight');
  await expect(input).toHaveValue(String(value));
  // Commit the native control's current value just as a keyboard user does.
  await input.press('Tab');
}

export async function configureBatch(
  page: Page,
  options: { cap?: number; n?: number; k?: number; seed?: string; noise?: number; loss?: number } = {},
): Promise<void> {
  await openStage(page, 'experiment');
  await page.locator('#pulse-count').selectOption(String(options.cap ?? 1024));
  await page.locator('#key-target').fill(String(options.n ?? 230));
  await page.locator('#key-target').press('Tab');
  await page.locator('#test-target').fill(String(options.k ?? 230));
  await page.locator('#test-target').press('Tab');
  await page.locator('#experiment-seed').fill(options.seed ?? 'qa-normal-channel');
  await page.locator('#experiment-seed').press('Tab');
  await setPercent(page, '#loss-rate', options.loss ?? 0);
  await setPercent(page, '#noise-rate', options.noise ?? 0);
  await page.locator('#qber-tolerance').selectOption('2');
  await page.locator('#security-epsilon').selectOption('0.000001');
}

export async function completeBatch(page: Page): Promise<void> {
  await openStage(page, 'experiment');
  await page.locator('#run-batch').click();
  await expect(page.locator('#finish-run')).toBeEnabled();
  await page.locator('#finish-run').click();
  await expect(page.locator('#finish-run')).toBeDisabled();
}

/** Open a disclosure only through its summary, including nested disclosures. */
export async function openDisclosures(page: Page, scope = 'body'): Promise<void> {
  const disclosures = page.locator(scope + ' details');
  for (let index = 0; index < await disclosures.count(); index++) {
    // Opening a disclosure changes :not([open]); its stable DOM index does not.
    // Keep that identity for the post-click assertion instead of selecting the
    // next closed disclosure after the native summary action.
    const details = disclosures.nth(index);
    const summary = details.locator(':scope > summary');
    if (await summary.isVisible() && await details.getAttribute('open') === null) {
      await summary.click();
      await expect(details).toHaveAttribute('open', '');
    }
  }
}

export async function report(page: Page): Promise<{ raw: string; data: any }> {
  await openStage(page, 'message');
  await openDisclosures(page, '#panel-message');
  const pending = page.waitForEvent('download');
  await page.locator('#download-report').click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('quantum-link-experiment.json');
  const path = await download.path();
  expect(path).not.toBeNull();
  const raw = await readFile(path!, 'utf8');
  return { raw, data: JSON.parse(raw) };
}
