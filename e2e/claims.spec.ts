import {
  test, expect, visit, openStage, openDisclosures, configureBatch,
  completeBatch, preparePad, numeric, report,
} from './fixtures';
import { watchPageErrors } from './gate';

/**
 * These tests own displayed scientific and workflow claims. They do not import
 * the production model to compute their expected values. Model mutations have
 * separate independent numerical fixtures in the finite-key unit suite.
 */

test('the first screen exposes starting actions, manual choices and reviewed reading', async ({ page }) => {
  await visit(page);
  await expect(page.locator('#prepare-photon')).toHaveText('Send one photon');
  await expect(page.locator('#run-experiment')).toHaveText('Run planned block');
  for (const id of ['#manual-alice-bit', '#manual-alice-basis', '#manual-bob-basis']) {
    await expect(page.locator(id)).toBeVisible();
  }
  await expect(page.locator('#event-position')).toHaveText('No photon selected');
  await expect(page.locator('#recovered-output')).toHaveText('No delivered message yet');
  expect(await numeric(page, '#count-transmitted')).toBe(0);
  const reading = page.locator('#further-reading');
  await expect(reading).toBeVisible();
  await expect(reading.locator('h2')).toHaveText('Further reading');
  expect(await reading.evaluate(element => element.closest('main') === null)).toBe(true);
  const dois = await reading.locator('a[href^="https://doi.org/"]').evaluateAll(links =>
    links.map(link => link.getAttribute('href')),
  );
  expect(dois).toEqual([
    'https://doi.org/10.26421/qic15.5-6-6',
    'https://doi.org/10.1103/PhysRevApplied.20.064040',
    'https://doi.org/10.1038/ncomms1631',
    'https://doi.org/10.1117/12.664114',
  ]);
});

test('the quick batch action starts a paused batch and selects its settings stage', async ({ page }) => {
  await visit(page);
  await page.locator('#run-experiment').click();
  await expect(page.locator('#tab-experiment')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#experiment-seed')).toBeVisible();
  await expect(page.locator('#finish-run')).toBeEnabled();
  await expect(page.locator('#play-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#run-status')).toContainText(/Batch acquired|paused/i);
});

test('a manual photon replaces both bench and record without changing batch evidence', async ({ page }) => {
  await visit(page);
  await page.locator('#run-experiment').click();
  await expect(page.locator('#run-status')).toContainText(/Batch acquired/i);
  await expect(page.locator('#count-transmitted')).toHaveText('1');
  // Read one settled DOM snapshot so batch acquisition cannot split the counters.
  const counts = () => page.evaluate(() => ({
    transmitted: document.getElementById('count-transmitted')!.textContent,
    detected: document.getElementById('count-detected')!.textContent,
    sifted: document.getElementById('count-sifted')!.textContent,
  }));
  const before = await counts();
  await openStage(page, 'photon');
  await page.locator('#manual-alice-bit').selectOption('0');
  await page.locator('#manual-alice-basis').selectOption('0');
  await page.locator('#manual-bob-basis').selectOption('0');
  await page.locator('#prepare-photon').click();
  for (let i = 0; i < 3; i++) await page.locator('#photon-next').click();
  await expect(page.locator('#event-position')).toHaveText(/Manual example/i);
  for (const id of ['#bench-alice', '#event-alice', '#bench-bob', '#event-bob']) {
    await expect(page.locator(id)).toContainText('0');
    await expect(page.locator(id)).toContainText('Z');
    await expect(page.locator(id)).not.toContainText('X');
  }
  await expect(page.locator('#event-position')).not.toContainText(/Batch pulse/i);
  expect(await counts()).toEqual(before);
});

test('batch completion advertises reconciliation readiness and names where confirmation happens', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { seed: 'qa-ready-reconciliation' });
  await completeBatch(page);
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-status')).toContainText(/ready/i);
  await expect(page.locator('#reconcile-status')).not.toContainText(/Complete a batch/i);
  await expect(page.locator('#reconcile-button')).toBeEnabled();
  await page.locator('#reconcile-button').click();
  await expect(page.locator('#reconcile-status')).toContainText(/confirm/i);
  await expect(page.locator('#reconcile-status')).toContainText(/Distill teaching key/i);
  await openDisclosures(page, '#panel-reconcile');
  await expect(page.locator('#panel-reconcile')).toContainText(/confirmation hash is performed when you select Distill teaching key/i);
});

test('the displayed finite budget matches an independent fixed-plan numerical fixture', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { cap: 32768, n: 7372, k: 7372, seed: 'qa-positive-finite-key' });
  await completeBatch(page);
  await openStage(page, 'key');
  const n = await numeric(page, '#budget-n');
  const k = await numeric(page, '#budget-k');
  const leak = await numeric(page, '#budget-leak');
  expect({ n, k, leak }).toEqual({ n: 7372, k: 7372, leak: 2102 });

  // Independently evaluated Table I / equation (2) specialization:
  // μ=.06422429797390616, nh=3073.3249460448255,
  // security=60.794705707972525, raw=2135.880348247202.
  const epsilon = 1e-6;
  const q = 0.02;
  const mu = Math.sqrt(((n + k) / (n * k)) * ((k + 1) / k) * Math.log(4 / epsilon));
  const p = q + mu;
  const entropy = p >= 0.5 ? 1 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
  const security = Math.log2(2 / (epsilon * epsilon * epsilon));
  const raw = n * (1 - entropy) - leak - security;
  expect(mu).toBeCloseTo(0.06422429797390616, 13);
  expect(raw).toBeCloseTo(2135.880348247202, 9);
  expect(await numeric(page, '#budget-output')).toBe(Math.max(0, Math.floor(raw)));
  expect(await numeric(page, '#budget-output')).toBe(2135);

  // A positive theoretical budget is not yet an extracted, confirmed pad.
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#send-message')).toBeDisabled();
  await openStage(page, 'reconcile');
  await page.locator('#reconcile-button').click();
  await openStage(page, 'message');
  expect(await numeric(page, '#key-balance')).toBe(0);
});

test('a successful extraction still visibly disclaims secrecy of public-seed output', async ({ page, browser }) => {
  await preparePad(page);
  expect(await numeric(page, '#key-balance')).toBe(2135);
  await openStage(page, 'key');
  await openDisclosures(page, '#panel-key');
  expect(await numeric(page, '#teaching-key-bits')).toBe(2135);
  const firstPreview = await page.locator('#teaching-key-preview').innerText();
  await openStage(page, 'message');
  await page.locator('#send-message').click();
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  const firstCiphertext = await page.locator('#ciphertext-output').innerText();

  // A separate browser context has no shared application state. The same
  // public seed and plan reproduce a successful teaching output and message.
  const independent = await browser.newContext({
    baseURL: new URL('.', page.url()).href,
    colorScheme: 'dark',
  });
  const replay = await independent.newPage();
  const replayErrors = watchPageErrors(replay);
  try {
    await preparePad(replay);
    expect(await numeric(replay, '#key-balance')).toBe(2135);
    await openStage(replay, 'key');
    await openDisclosures(replay, '#panel-key');
    await expect(replay.locator('#teaching-key-preview')).toHaveText(firstPreview);
    await openStage(replay, 'message');
    await replay.locator('#send-message').click();
    await expect(replay.locator('#recovered-output')).toHaveText('GOD IS LOVE');
    await expect(replay.locator('#ciphertext-output')).toHaveText(firstCiphertext);
    expect(await numeric(replay, '#key-balance')).toBe(2047);
  } finally {
    await independent.close();
  }
  expect(replayErrors, 'independent replay has no page or console errors').toEqual([]);

  // Judge the limitation after the successful reproducibility evidence.
  await openStage(page, 'key');
  await expect(page.locator('#public-seed-limitation')).toBeVisible();
  await expect(page.locator('#public-seed-limitation')).toContainText(/public replay seed/i);
  await expect(page.locator('#public-seed-limitation')).toContainText(/do not establish real secrecy/i);
  await openStage(page, 'message');
  await expect(page.locator('#panel-message')).toContainText(/provides no real confidentiality/i);
});

test('flipping one ciphertext bit delivers altered plaintext while every delivery check still passes', async ({ page }) => {
  await preparePad(page);
  await page.locator('#send-message').click();
  await expect(page.locator('#delivery-verdict')).toHaveText('DELIVERED, UNALTERED');
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');
  const originalCiphertext = await page.locator('#ciphertext-output').innerText();
  const passingChecks = 'PASS · key agreement confirmed earlier. PASS · exact pad length. PASS · Bob’s decryption completed.';
  await expect(page.locator('#message-checks')).toHaveText(passingChecks);
  await expect(page.locator('#flip-ciphertext')).toBeEnabled();

  await page.locator('#flip-ciphertext').click();
  await expect(page.locator('#ciphertext-output')).not.toHaveText(originalCiphertext);
  // Flipping bit zero changes the first plaintext byte from G (0x47) to F (0x46).
  await expect(page.locator('#recovered-output')).toHaveText('FOD IS LOVE');
  await expect(page.locator('#message-checks')).toHaveText(passingChecks);
  await expect(page.locator('#delivery-verdict')).toHaveText('DELIVERED, AND ALTERED');
  await expect(page.locator('#alteration-explanation')).toBeVisible();
  await expect(page.locator('#alteration-explanation')).toContainText('This one-time pad does not detect changes.');
  await expect(page.locator('#alteration-explanation')).toContainText('Every check it performs still passes because none checks integrity.');
  await expect(page.locator('#flip-ciphertext')).toBeDisabled();
});

test('unchanged controls preserve evidence while real changes retire it with an explanation', async ({ page }) => {
  await preparePad(page);
  await page.locator('#send-message').click();
  const before = await numeric(page, '#key-balance');
  await openStage(page, 'experiment');
  // Native unchanged events cover focus/blur and reselecting the current value.
  // No model state or document visibility is modified by this test.
  await page.locator('#noise-rate').dispatchEvent('input');
  await page.locator('#noise-rate').dispatchEvent('change');
  await page.locator('#qber-tolerance').dispatchEvent('change');
  expect(await numeric(page, '#key-balance')).toBe(before);
  await expect(page.locator('#recovered-output')).toHaveText('GOD IS LOVE');

  await page.locator('#noise-rate').focus();
  await page.locator('#noise-rate').press('ArrowRight');
  await page.locator('#noise-rate').press('Tab');
  expect(await numeric(page, '#key-balance')).toBe(0);
  await expect(page.locator('#run-status')).toContainText(/(?:settings|inputs).*changed|changed.*(?:settings|inputs)/i);
  await expect(page.locator('#recovered-output')).not.toHaveText('GOD IS LOVE');
  await openStage(page, 'message');
  await expect(page.locator('#send-message')).toBeDisabled();
  await openDisclosures(page, '#panel-message');
  await expect(page.locator('#download-report')).toBeDisabled();
});

test('understanding milestones require correct answers rather than running an experiment', async ({ page }) => {
  await visit(page);
  await configureBatch(page);
  await completeBatch(page);
  for (const id of ['#mission-measure', '#mission-sift', '#mission-scale']) {
    await expect(page.locator(id)).toHaveAttribute('data-complete', 'false');
  }
  await openStage(page, 'photon');
  await openDisclosures(page, '#panel-photon');
  await page.locator('#prediction-measurement').selectOption('equal');
  await page.locator('#check-measurement').click();
  await expect(page.locator('#mission-measure')).toHaveAttribute('data-complete', 'false');
  await page.locator('#prediction-measurement').selectOption('certain');
  await page.locator('#check-measurement').click();
  await expect(page.locator('#mission-measure')).toHaveAttribute('data-complete', 'true');

  await openStage(page, 'evidence');
  await openDisclosures(page, '#panel-evidence');
  await page.locator('#prediction-sifting').selectOption('compatible');
  await page.locator('#check-sifting').click();
  await expect(page.locator('#mission-sift')).toHaveAttribute('data-complete', 'false');
  await page.locator('#prediction-sifting').selectOption('key-basis');
  await page.locator('#check-sifting').click();
  await expect(page.locator('#mission-sift')).toHaveAttribute('data-complete', 'true');

  await openStage(page, 'key');
  await expect(page.locator('#planning-results')).toBeHidden();
  await page.locator('#prediction-scaling').selectOption('exactly-double');
  await page.locator('#check-scaling').click();
  await expect(page.locator('#mission-scale')).toHaveAttribute('data-complete', 'false');
  await expect(page.locator('#planning-results')).toBeVisible();
  await page.locator('#prediction-scaling').selectOption('depends');
  await page.locator('#check-scaling').click();
  await expect(page.locator('#mission-scale')).toHaveAttribute('data-complete', 'true');
  await expect(page.locator('#mission-deliver')).toHaveAttribute('data-complete', 'false');
});

test('all-stages view is opt-in and hidden panels return to being genuinely hidden', async ({ page }) => {
  await visit(page);
  await openStage(page, 'key');
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1);
  await page.locator('#view-full').check();
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(8);
  await page.locator('#view-full').uncheck();
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1);
  await expect(page.locator('#panel-key')).toBeVisible();
  for (const stage of ['photon', 'experiment', 'evidence', 'reconcile', 'eve', 'message']) {
    await expect(page.locator('#panel-' + stage)).toBeHidden();
  }
  await expect(page.locator('#challenge')).toBeHidden();
});

test('with all stages shown, choosing a stage brings that stage into view', async ({ page }) => {
  await visit(page);
  await page.locator('#view-full').check();
  await page.locator('#tab-message').click();
  await expect(page.locator('#tab-message')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-message')).toBeInViewport();
  await page.locator('#tab-photon').click();
  await expect(page.locator('#panel-photon')).toBeInViewport();
});

test('the larger-block suggestion names the sizes it filled in, and brings that stage into view', async ({ page }) => {
  await visit(page);
  // The opening block of 900 + 900 gives too short a key, so the lab suggests a larger one.
  await configureBatch(page, { cap: 4096, n: 900, k: 900, seed: 'qa-larger-block', noise: 1 });
  await completeBatch(page);
  await page.locator('#view-full').check();
  await expect(page.locator('#recommend-signals')).toBeVisible();
  await page.locator('#recommend-signals').click();
  const n = Number(await page.locator('#key-target').inputValue());
  const k = Number(await page.locator('#test-target').inputValue());
  expect(n).toBeGreaterThan(900);
  await expect(page.locator('#run-status')).toContainText(`n = ${n.toLocaleString('en-US')}, k = ${k.toLocaleString('en-US')}.`);
  await expect(page.locator('#panel-experiment')).toBeInViewport();
});

test('sample count, mismatches, QBER and Wilson interval agree across UI and exported data', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { cap: 4096, n: 921, k: 921, seed: 'qa-observed-statistics', noise: 1 });
  await completeBatch(page);
  await openStage(page, 'evidence');
  const observed = await page.locator('#qber-observed').innerText();
  const intervalText = await page.locator('#qber-interval').innerText();
  const { data } = await report(page);
  const n = data.sample.n as number;
  const mismatches = data.sample.errors as number;
  expect(n).toBeGreaterThan(0);
  expect(mismatches).toBeGreaterThanOrEqual(0);
  expect(mismatches).toBeLessThanOrEqual(n);
  expect(n).toBe(await numeric(page, '#count-sampled'));
  expect(mismatches).toBe(await numeric(page, '#count-mismatches'));
  const p = mismatches / n;
  expect(data.sample.qber).toBeCloseTo(p, 12);
  const z = 1.959963984540054;
  const denominator = 1 + z * z / n;
  const center = (p + z * z / (2 * n)) / denominator;
  const half = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n) / denominator;
  const bounds = [Math.max(0, center - half), Math.min(1, center + half)];

  const printedPercent = (text: string) => Array.from(text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)).map(match => ({
    value: Number(match[1]),
    tolerance: 0.5 * 10 ** -(match[1].split('.')[1]?.length ?? 0) + 1e-9,
  }));
  const printed = printedPercent(observed);
  expect(printed).toHaveLength(1);
  expect(Math.abs(printed[0].value - 100 * p)).toBeLessThanOrEqual(printed[0].tolerance);
  const interval = printedPercent(intervalText);
  expect(interval).toHaveLength(2);
  for (let i = 0; i < 2; i++) {
    expect(Math.abs(interval[i].value - 100 * bounds[i])).toBeLessThanOrEqual(interval[i].tolerance);
  }
});

test('a normal noisy run that exceeds Q names that cause rather than claiming missing statistics', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { cap: 4096, n: 921, k: 921, seed: 'qa-noisy-abort', noise: 8 });
  await completeBatch(page);
  await openStage(page, 'evidence');
  await expect(page.locator('#qber-observed')).toContainText('%');
  await expect(page.locator('#sample-decision')).toContainText(/exceed|abort|tolerance/i);
  await expect(page.locator('#sample-decision')).not.toContainText(/insufficient statistics/i);
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-button')).toBeDisabled();
  await openStage(page, 'key');
  await expect(page.locator('#key-status')).toContainText(/QBER|tolerance|test.*error/i);
  await expect(page.locator('#distill-button')).toBeDisabled();
});
