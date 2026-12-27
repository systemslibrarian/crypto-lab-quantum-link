import {
  test, expect, visit, preparePad, configureBatch, completeBatch, openStage,
  numeric, setPercent, openDisclosures, report,
} from './fixtures';

test('the BB84 workflow spends exactly 88 bits for the default message', async ({ page }, info) => {
  await preparePad(page);
  await expect(page.locator('#message-input')).toHaveValue('GOD IS LOVE');
  expect(await numeric(page, '#message-bytes')).toBe(11);
  expect(await numeric(page, '#message-bits')).toBe(88);
  const before = await numeric(page, '#key-balance');
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  await expect(page.locator('#ciphertext-output')).not.toBeEmpty();
  expect(await numeric(page, '#key-balance')).toBe(before - 88);
  await expect(page.locator('#distill-button')).toBeDisabled();
  await page.screenshot({ path: info.outputPath('desktop-message-delivered.png'), fullPage: true });
});

test('message accounting uses UTF-8 bytes and preserves multilingual text', async ({ page }) => {
  await preparePad(page);
  await page.locator('#message-input').fill('é🙂');
  expect(await numeric(page, '#message-bytes')).toBe(6);
  expect(await numeric(page, '#message-bits')).toBe(48);
  const before = await numeric(page, '#key-balance');
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('é🙂');
  expect(await numeric(page, '#key-balance')).toBe(before - 48);
});

test('an oversized message spends no bits and a later one-byte message still works', async ({ page }) => {
  await preparePad(page);
  const before = await numeric(page, '#key-balance');
  await page.locator('#message-input').fill('X'.repeat(Math.floor(before / 8) + 1));
  expect(await numeric(page, '#message-bits')).toBeGreaterThan(before);
  await expect(page.locator('#send-message')).toBeEnabled();
  await page.locator('#send-message').click();
  await expect(page.locator('#message-status')).toContainText(/enough|need|short|available|exceed/i);
  expect(await numeric(page, '#key-balance')).toBe(before);
  await page.locator('#message-input').fill('A');
  await expect(page.locator('#send-message')).toBeEnabled();
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('A');
  expect(await numeric(page, '#key-balance')).toBe(before - 8);
});

test('starting a new batch clears the old balance and delivered output', async ({ page }) => {
  await preparePad(page);
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  await openStage(page, 'experiment');
  await page.locator('#run-batch').click();
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#send-message')).toBeDisabled();
  await expect(page.locator('#recovered-output')).not.toHaveText('GOD IS LOVE');
  await openStage(page, 'key');
  await expect(page.locator('#distill-button')).toBeDisabled();
});

test('one reconciled block cannot replenish spent bits through repeated extraction', async ({ page }) => {
  await preparePad(page);
  const before = await numeric(page, '#key-balance');
  await openStage(page, 'key');
  await expect(page.locator('#distill-button')).toBeDisabled();
  // Native HTMLElement.click() on a disabled control must be inert.
  await page.locator('#distill-button').evaluate(button => (button as HTMLButtonElement).click());
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(before);
  await page.locator('#send-message').click();
  const spent = await numeric(page, '#key-balance');
  await openStage(page, 'key');
  await page.locator('#distill-button').evaluate(button => (button as HTMLButtonElement).click());
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(spent);
});

test('controls are named and a batch photon is operable by keyboard', async ({ page }) => {
  await visit(page);
  for (const button of await page.locator('button:visible').all()) {
    await expect(button).toHaveAccessibleName(/\S/);
  }
  for (const id of ['#manual-alice-bit', '#manual-alice-basis', '#manual-bob-basis']) {
    await expect(page.locator(id)).toHaveAccessibleName(/\S/);
  }
  await openStage(page, 'experiment');
  for (const id of ['#pulse-count', '#key-target', '#test-target', '#loss-rate', '#noise-rate', '#qber-tolerance', '#security-epsilon']) {
    await expect(page.locator(id)).toHaveAccessibleName(/\S/);
  }
  await page.locator('#run-batch').click();
  const before = await page.locator('#count-transmitted').innerText();
  await page.locator('#next-photon').focus();
  await expect(page.locator('#next-photon')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#count-transmitted')).not.toHaveText(before);
});

test('320px screens show one stage with Alice and Bob together and settings before results', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await visit(page);
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1);
  for (const id of ['#bench-alice', '#bench-bob']) {
    await expect(page.locator(id)).toBeVisible();
    const rect = await page.locator(id).boundingBox();
    expect(rect, id + ' must have visible geometry').not.toBeNull();
    expect(rect!.x).toBeGreaterThanOrEqual(-1);
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(321);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  await page.screenshot({ path: info.outputPath('mobile-one-photon.png'), fullPage: true });
  await openStage(page, 'experiment');
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1);
  const settings = await page.locator('#experiment-seed').boundingBox();
  const result = await page.locator('#count-transmitted').boundingBox();
  expect(settings).not.toBeNull();
  expect(result).not.toBeNull();
  expect(settings!.y).toBeLessThan(result!.y);
  await page.screenshot({ path: info.outputPath('mobile-settings-first.png'), fullPage: true });
});

test('the production entry loads JavaScript and styles under the Pages base path', async ({ page, request }) => {
  await visit(page);
  const assets = await page.locator('script[type="module"][src], link[rel="stylesheet"][href]').evaluateAll(nodes =>
    nodes.map(node => node instanceof HTMLScriptElement ? node.src : (node as HTMLLinkElement).href),
  );
  expect(assets.length).toBeGreaterThanOrEqual(2);
  const local = assets.filter(url => new URL(url).origin === new URL(page.url()).origin);
  expect(local.length).toBeGreaterThanOrEqual(2);
  for (const url of local) {
    expect(new URL(url).pathname).toMatch(/^\/crypto-lab-quantum-link\/assets\//);
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    expect(response.headers()['content-type']).toMatch(url.endsWith('.css') ? /text\/css/ : /(?:java|ecma)script/);
  }
});

test('a short finite-key block never substitutes raw bits for an unavailable output key', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { cap: 4096, n: 460, k: 460, seed: 'qa-no-finite-key' });
  await completeBatch(page);
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-button')).toBeEnabled();
  await page.locator('#reconcile-button').click();
  await openStage(page, 'key');
  expect(await numeric(page, '#budget-output')).toBe(0);
  await expect(page.locator('#distill-button')).toBeEnabled();
  await page.locator('#distill-button').click();
  await expect(page.locator('#distill-button')).toBeDisabled();
  await expect(page.locator('#distill-status')).toContainText(/zero|no.*key|no.*output/i);
  await expect(page.locator('#key-status')).toContainText(/zero|no positive|too (?:few|small)|insufficient|larger|more signals/i);
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#send-message')).toBeDisabled();
  await expect(page.locator('#recovered-output')).not.toHaveText('GOD IS LOVE');
});

test('an unrun experiment displays missing observations and cannot export evidence', async ({ page }) => {
  await visit(page);
  expect(await numeric(page, '#count-transmitted')).toBe(0);
  await openStage(page, 'evidence');
  await expect(page.locator('#qber-observed')).toHaveText(/^(?:—|Insufficient statistics)$/);
  await expect(page.locator('#qber-interval')).toHaveText('Insufficient statistics');
  await openDisclosures(page, '#panel-evidence');
  await openStage(page, 'message');
  await openDisclosures(page, '#panel-message');
  await expect(page.locator('#download-report')).toBeDisabled();
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-button')).toBeDisabled();
});

test('the single-photon lesson displays Born probabilities without granting pad bits', async ({ page }) => {
  await visit(page);
  await page.locator('#manual-alice-bit').selectOption('1');
  await page.locator('#manual-alice-basis').selectOption('1');
  await page.locator('#manual-bob-basis').selectOption('1');
  await page.locator('#prepare-photon').click();
  for (let i = 0; i < 3; i++) await page.locator('#photon-next').click();
  await openDisclosures(page, '#panel-photon');
  await expect(page.locator('#physics-result')).toContainText(/(?:Observed bit|bit)[: ]+1/i);
  await expect(page.locator('#physics-probabilities')).toContainText('100%');
  await page.locator('#manual-alice-basis').selectOption('0');
  await page.locator('#prepare-photon').click();
  for (let i = 0; i < 3; i++) await page.locator('#photon-next').click();
  await expect(page.locator('#physics-probabilities')).toHaveText(/50%.*50%/);
  await expect(page.locator('#event-outcome')).toContainText(/discard/i);
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(0);
});

test('a public seed replays the same photon records and a changed seed changes them', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { seed: 'qa-replay-identical' });
  const snapshot = async () => {
    await openStage(page, 'evidence');
    await openDisclosures(page, '#panel-evidence');
    return {
      rows: await page.locator('#ledger-body').innerText(),
      detected: await page.locator('#count-detected').innerText(),
      sifted: await page.locator('#count-sifted').innerText(),
      sampled: await page.locator('#count-sampled').innerText(),
      qber: await page.locator('#qber-observed').innerText(),
    };
  };
  await completeBatch(page);
  const first = await snapshot();
  await completeBatch(page);
  expect(await snapshot()).toEqual(first);
  await openStage(page, 'experiment');
  await page.locator('#experiment-seed').fill('qa-replay-changed');
  await page.locator('#experiment-seed').press('Tab');
  await completeBatch(page);
  expect(await snapshot()).not.toEqual(first);
});

test('twenty repetitions and A/B runs are exported locally without message or raw keys', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { seed: 'qa-run-a' });
  await completeBatch(page);
  await openStage(page, 'evidence');
  await openDisclosures(page, '#panel-evidence');
  await page.locator('#save-run-a').click();
  await configureBatch(page, { seed: 'qa-run-b', noise: 4 });
  await completeBatch(page);
  await openStage(page, 'evidence');
  await page.locator('#save-run-b').click();
  await expect(page.locator('#comparison-body')).toContainText('qa-run-a');
  await expect(page.locator('#comparison-body')).toContainText('qa-run-b');
  await page.locator('#repeat-runs').click();
  await expect(page.locator('#experiment-body tr')).toHaveCount(20);
  await expect(page.locator('#repeat-runs')).toBeEnabled();
  await expect(page.locator('#qber-observed')).toContainText('%');
  await expect(page.locator('#qber-interval')).toContainText('%');
  await openStage(page, 'message');
  await openDisclosures(page, '#panel-message');
  await page.locator('#report-conclusion').fill('Normal channel noise changes the observed X-test error rate.');
  const { raw, data } = await report(page);
  expect(data.schema).toBe('quantum-link-experiment/v2');
  expect(data.seed).toBe('qa-run-b');
  expect(data.settings.noise).toBe(0.04);
  expect(data.sample.n).toBeGreaterThan(0);
  expect(data.repeatedBatches).toHaveLength(20);
  expect(data.comparison.a.seed).toBe('qa-run-a');
  expect(data.comparison.b.seed).toBe('qa-run-b');
  expect(data.conclusion).toBe('Normal channel noise changes the observed X-test error rate.');
  expect(data.limitations.length).toBeGreaterThan(0);
  expect(raw).not.toContain('GOD IS LOVE');
  expect(raw).not.toMatch(/"(keyBits|bobKeyBits|plaintext|ciphertext)"\s*:/);
});

test('cap exhaustion after successful delivery cannot release any previous pad material', async ({ page }) => {
  await preparePad(page);
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  expect(await numeric(page, '#key-balance')).toBe(2047);

  await openStage(page, 'experiment');
  await page.locator('#pulse-count').selectOption('1024');
  // The cap is an acquisition stop, not a formula for the user's quotas.
  await expect(page.locator('#key-target')).toHaveValue('7372');
  await expect(page.locator('#test-target')).toHaveValue('7372');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#recovered-output')).not.toHaveText('GOD IS LOVE');
  await completeBatch(page);
  expect(await numeric(page, '#count-transmitted')).toBe(1024);

  await openStage(page, 'evidence');
  await expect(page.locator('#sample-decision')).toContainText(/insufficient statistics/i);
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-button')).toBeDisabled();
  await openStage(page, 'key');
  await expect(page.locator('#distill-button')).toBeDisabled();
  await expect(page.locator('#key-status')).toContainText(/insufficient statistics/i);
  await openDisclosures(page, '#panel-key');
  expect(await numeric(page, '#teaching-key-bits')).toBe(0);
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#send-message')).toBeDisabled();
  const { data } = await report(page);
  expect(data.status).toBe('insufficient-statistics');
  expect(data.usage.remainingBits).toBe(0);
  expect(data.usage.consumedBits).toBe(0);
  expect(data.extraction).toBeNull();
});

test('an invalid target retires the pad safely and valid targets recover the full workflow', async ({ page }) => {
  await preparePad(page);
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  expect(await numeric(page, '#key-balance')).toBe(2047);

  await openStage(page, 'experiment');
  await page.locator('#key-target').fill('');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#recovered-output')).not.toHaveText('GOD IS LOVE');
  await expect(page.locator('#run-status')).toContainText(/target|quota|\bn\b|\bk\b/i);
  await expect(page.locator('#run-status')).toContainText(/enter|valid|whole|integer|required|empty/i);
  await expect(page.locator('#run-batch')).toBeDisabled();
  await openStage(page, 'message');
  await expect(page.locator('#send-message')).toBeDisabled();

  await openStage(page, 'experiment');
  await page.locator('#key-target').fill('7372');
  await page.locator('#key-target').press('Tab');
  await expect(page.locator('#test-target')).toHaveValue('7372');
  await expect(page.locator('#run-batch')).toBeEnabled();
  await completeBatch(page);
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-button')).toBeEnabled();
  await page.locator('#reconcile-button').click();
  await openStage(page, 'key');
  await expect(page.locator('#distill-button')).toBeEnabled();
  await page.locator('#distill-button').click();
  await openStage(page, 'message');
  await expect.poll(() => numeric(page, '#key-balance')).toBe(2135);
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  expect(await numeric(page, '#key-balance')).toBe(2047);
});
