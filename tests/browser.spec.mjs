import { test as base, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Every scenario fails on an unhandled browser error, including asynchronous
// event handlers. These are real browser interactions, not mocked engine calls.
const test = base.extend({
  browserErrors: [async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await use(errors);
    expect(errors, 'Unhandled browser errors').toEqual([]);
  }, { auto: true }]
});

async function numeric(page, id) {
  const value = (await page.locator(id).innerText()).replace(/[^\d]/g, '');
  expect(value, id + ' must display a numeric value').not.toBe('');
  return Number(value);
}

async function setRange(page, id, value) {
  await page.locator(id).evaluate((input, next) => {
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

async function prepareIdealRun(page) {
  await page.goto('/');
  await page.locator('#pulse-count').selectOption('2048');
  await setRange(page, '#loss-rate', 0);
  await setRange(page, '#noise-rate', 0);
  await page.locator('#new-run').click();
  await page.locator('#finish-run').click();
  await expect(page.locator('#reconcile-button')).toBeEnabled();
  await page.locator('#reconcile-button').click();
  await expect(page.locator('#distill-button')).toBeEnabled();
  await page.locator('#distill-button').click();
  await expect(page.locator('#send-message')).toBeEnabled();
  expect(await numeric(page, '#key-balance')).toBeGreaterThanOrEqual(88);
}

for (const protocol of ['bb84']) {
  test(protocol.toUpperCase() + ' completes the teaching workflow and spends exactly 88 pad bits', async ({ page }, testInfo) => {
    await prepareIdealRun(page);
    await expect(page.locator('#message-input')).toHaveValue('GOD IS LOVE');
    expect(await numeric(page, '#message-bytes')).toBe(11);
    expect(await numeric(page, '#message-bits')).toBe(88);
    const before = await numeric(page, '#key-balance');
    await page.locator('#send-message').click();
    await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
    await expect(page.locator('#ciphertext-output')).not.toBeEmpty();
    expect(await numeric(page, '#key-balance')).toBe(before - 88);
    await expect(page.locator('#distill-button')).toBeDisabled();
    await page.screenshot({ path: testInfo.outputPath(protocol + '-complete.png'), fullPage: true });
  });
}

test('message accounting uses UTF-8 bytes and decrypts multilingual text', async ({ page }) => {
  await prepareIdealRun(page);
  await page.locator('#message-input').fill('é🙂');
  expect(await numeric(page, '#message-bytes')).toBe(6);
  expect(await numeric(page, '#message-bits')).toBe(48);
  const before = await numeric(page, '#key-balance');
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('é🙂');
  expect(await numeric(page, '#key-balance')).toBe(before - 48);
});

test('an oversized message leaves the entire key balance unchanged', async ({ page }) => {
  await prepareIdealRun(page);
  const before = await numeric(page, '#key-balance');
  await page.locator('#message-input').fill('X'.repeat(Math.floor(before / 8) + 1));
  expect(await numeric(page, '#message-bits')).toBeGreaterThan(before);
  const send = page.locator('#send-message');
  if (await send.isEnabled()) await send.click();
  await expect(page.locator('#message-status')).toContainText(/enough|need|short|available|exceed/i);
  expect(await numeric(page, '#key-balance')).toBe(before);
  // Replacing the oversized message with one byte should still spend only eight.
  await page.locator('#message-input').fill('A');
  await expect(send).toBeEnabled();
  await send.click();
  await expect(page.locator('#recovered-output')).toHaveText('A');
  expect(await numeric(page, '#key-balance')).toBe(before - 8);
});

test('starting a new run clears old key material and stale delivery output', async ({ page }) => {
  await prepareIdealRun(page);
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  await page.locator('#new-run').click();
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#send-message')).toBeDisabled();
  await expect(page.locator('#distill-button')).toBeDisabled();
  await expect(page.locator('#recovered-output')).not.toHaveText('GOD IS LOVE');
});

test('one source block cannot be distilled repeatedly to replenish spent key', async ({ page }) => {
  await prepareIdealRun(page);
  const initial = await numeric(page, '#key-balance');
  await expect(page.locator('#distill-button')).toBeDisabled();
  // Native click on a disabled button must be inert.
  await page.locator('#distill-button').evaluate(button => button.click());
  expect(await numeric(page, '#key-balance')).toBe(initial);
  await page.locator('#send-message').click();
  const spent = await numeric(page, '#key-balance');
  await page.locator('#distill-button').evaluate(button => button.click());
  expect(await numeric(page, '#key-balance')).toBe(spent);
});

test('controls have accessible names and the photon step is keyboard operable', async ({ page }) => {
  await page.goto('/');
  for (const button of await page.locator('button:visible').all()) {
    await expect(button).toHaveAccessibleName(/\S/);
  }
  for (const id of ['#pulse-count', '#loss-rate', '#noise-rate', '#sample-fraction', '#entropy-assumption', '#message-input']) {
    await expect(page.locator(id)).toHaveAccessibleName(/\S/);
  }
  await page.locator('#new-run').click();
  const before = await page.locator('#event-position').innerText();
  await page.locator('#next-photon').focus();
  await expect(page.locator('#next-photon')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#event-position')).not.toHaveText(before);
});

test('small screens contain horizontal scrolling and preserve usable controls', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/');
  await expect(page.locator('#next-photon')).toBeVisible();
  const overflow = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth
  }));
  expect(overflow.page).toBeLessThanOrEqual(overflow.viewport + 1);
  await page.locator('#new-run').click();
  await page.locator('#next-photon').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('mobile.png'), fullPage: true });
});

test('preview server serves modules with the correct MIME type and hides unrelated files', async ({ request }) => {
  for (const path of ['/app.mjs', '/engine.mjs']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/javascript');
  }
  for (const path of ['/package.json', '/.git/config', '/engine.test.mjs', '/node_modules/@playwright/test/package.json']) {
    expect((await request.get(path)).status()).toBe(404);
  }
});

test('a zero assumed entropy budget never falls back to raw bits for encryption', async ({ page }) => {
  await page.goto('/');
  await page.locator('#pulse-count').selectOption('2048');
  await setRange(page, '#loss-rate', 0);
  await setRange(page, '#noise-rate', 0);
  await setRange(page, '#entropy-assumption', 0);
  await page.locator('#new-run').click();
  await page.locator('#finish-run').click();
  await page.locator('#reconcile-button').click();
  if (await page.locator('#distill-button').isEnabled()) {
    await page.locator('#distill-button').click();
  }
  expect(await numeric(page, '#teaching-key-bits')).toBe(0);
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#send-message')).toBeDisabled();
});

test('an unrun experiment reports missing observations instead of zero errors', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#qber-observed')).toHaveText('Insufficient statistics');
  await expect(page.locator('#qber-interval')).toHaveText('Insufficient statistics');
  expect(await numeric(page, '#count-transmitted')).toBe(0);
  await expect(page.locator('#reconcile-button')).toBeDisabled();
  await expect(page.locator('#download-report')).toBeDisabled();
});

test('the single-photon lesson shows correct probabilities without adding pad bits', async ({ page }) => {
  await page.goto('/');
  await page.locator('.manual-details > summary').click();
  await page.locator('#physics-details > summary').click();
  await page.locator('#manual-alice-bit').selectOption('1');
  await page.locator('#manual-alice-basis').selectOption('1');
  await page.locator('#manual-bob-basis').selectOption('1');
  await page.locator('#manual-measure').click();
  for (let i = 0; i < 3; i++) await page.locator('#photon-next').click();
  await expect(page.locator('#physics-result')).toContainText('Observed bit: 1');
  await expect(page.locator('#physics-probabilities')).toContainText('100%');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await page.locator('#manual-alice-basis').selectOption('0');
  await page.locator('#manual-measure').click();
  for (let i = 0; i < 3; i++) await page.locator('#photon-next').click();
  await expect(page.locator('#physics-probabilities')).toHaveText(/50%.*50%/);
  await expect(page.locator('#physics-result')).toContainText('discard');
  expect(await numeric(page, '#key-balance')).toBe(0);
});

test('the same public seed and settings reproduce the photon records exactly', async ({ page }) => {
  await page.goto('/');
  await page.locator('#experiment-seed').fill('qa-replay-identical');
  await page.locator('#new-run').click();
  await page.locator('#finish-run').click();
  await page.getByText('Instructor view', { exact: true }).click();
  await expect(page.locator('#ledger-body')).toBeVisible();
  const snapshot = async () => ({
    rows: await page.locator('#ledger-body').innerText({ timeout: 5000 }),
    detected: await page.locator('#count-detected').innerText(),
    sifted: await page.locator('#count-sifted').innerText(),
    sampled: await page.locator('#count-sampled').innerText(),
    qber: await page.locator('#qber-observed').innerText()
  });
  const first = await snapshot();
  await page.locator('#new-run').click();
  await page.locator('#finish-run').click();
  expect(await snapshot()).toEqual(first);
  await page.locator('#experiment-seed').fill('qa-replay-changed');
  await page.locator('#new-run').click();
  await page.locator('#finish-run').click();
  expect(await snapshot()).not.toEqual(first);
});

test('twenty repeated batches and A/B comparisons are captured in a local JSON report', async ({ page }) => {
  await page.goto('/');
  await page.locator('#experiment-seed').fill('qa-run-a');
  await page.locator('#new-run').click();
  await page.locator('#finish-run').click();
  await page.locator('.comparison-details > summary').click();
  await page.locator('#save-run-a').click();
  await page.locator('#experiment-seed').fill('qa-run-b');
  await setRange(page, '#noise-rate', 4);
  await page.locator('#new-run').click();
  await page.locator('#finish-run').click();
  await page.locator('#save-run-b').click();
  await expect(page.locator('#comparison-body')).toContainText('qa-run-a');
  await expect(page.locator('#comparison-body')).toContainText('qa-run-b');
  await page.locator('#repeat-runs').click();
  await expect(page.locator('#experiment-body tr')).toHaveCount(20);
  await expect(page.locator('#repeat-runs')).toBeEnabled();
  await expect(page.locator('#qber-observed')).toContainText('%');
  await expect(page.locator('#qber-interval')).toContainText('%');
  await page.locator('#report-conclusion').fill('Larger samples narrow the displayed interval.');
  const downloaded = page.waitForEvent('download');
  await page.locator('#download-report').click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe('quantum-link-experiment.json');
  const path = await download.path();
  expect(path).not.toBeNull();
  const raw = await readFile(path, 'utf8');
  const report = JSON.parse(raw);
  expect(report.schema).toBe('quantum-link-report-v1');
  expect(report.seed).toBe('qa-run-b');
  expect(report.settings.noise).toBe(0.04);
  expect(report.sample.compared).toBeGreaterThan(0);
  expect(report.repeatedBatches).toHaveLength(20);
  expect(report.comparison.a.seed).toBe('qa-run-a');
  expect(report.comparison.b.seed).toBe('qa-run-b');
  expect(report.conclusion).toBe('Larger samples narrow the displayed interval.');
  expect(report.limitations.length).toBeGreaterThan(0);
  // Reports describe experiments; they do not export message text or key arrays.
  expect(raw).not.toContain('GOD IS LOVE');
  expect(raw).not.toMatch(/"(keyBits|bobKeyBits|plaintext|ciphertext)"\s*:/);
});
