import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { NARROW, scan } from './gate';

const SOLUTION = readFileSync(new URL('../python/solutions/eve_recovery.py', import.meta.url), 'utf8');

async function runBatch(page: Page, source: string, trials: number): Promise<number> {
  await page.locator('#student-code').fill(source);
  await page.locator('#student-trials').fill(String(trials));
  await page.locator('#student-run').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'complete', { timeout: 240_000 });
  await expect(page.locator('#student-completed')).toHaveText(String(trials));
  return Number(await page.locator('#student-wins').textContent());
}

test.describe('Python Eve recovery Challenge', () => {
  test.setTimeout(360_000);

  test('uses the shared panel, exact callout, release metadata, legacy redirects and lazy runtime', async ({ page }) => {
    const pyodideRequests: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/pyodide/')) pyodideRequests.push(request.url());
    });
    await page.goto('.');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Eve.*Challenge/);
    await expect(page.locator('.cl-hero + .challenge-callout a')).toHaveText(
      '🎯 Challenge — write your own attack in Python and measure it →',
    );
    await page.locator('.challenge-callout a').click();
    await expect(page.locator('#challenge h2').first()).toHaveText('Challenge');
    await expect(page.locator('.challenge-kind')).toHaveText('Recover');
    await expect(page.locator('.challenge-level')).toHaveText('Intermediate');
    await expect(page.locator('#challenge')).toHaveAttribute('data-runner-release', '2026.12.10.1');
    await expect(page.locator('#challenge')).toHaveAttribute('data-pyodide-version', '314.0.8');
    await expect(page.locator('#student-code')).toHaveValue(/^def recover\(oracle\) -> bytes:/);
    expect(await page.locator('[data-challenge-part]').evaluateAll(nodes =>
      nodes.map(node => (node as HTMLElement).dataset.challengePart),
    )).toEqual(['title', 'goal', 'intro', 'reference', 'editor', 'execution', 'results', 'solution', 'share', 'kit']);
    await expect(page.locator('#student-python-kit a')).toHaveAttribute('href', 'quantum-link-python-kit.zip');
    await expect(page.locator('#student-native-kit-notice')).toContainText('local account’s permissions');
    expect(pyodideRequests).toEqual([]);

    for (const anchor of ['student-adversary', 'attack-challenge', 'challenge']) {
      await page.goto(`./#${anchor}`);
      await expect(page).toHaveURL(/#challenge$/);
      await expect(page.locator('#student-code')).toBeVisible();
      await expect(page.locator('#tab-challenge')).toHaveAttribute('aria-selected', 'true');
    }
    expect(pyodideRequests).toEqual([]);
  });

  test('keeps the winning angle and recovery rate out of visible copy and the starter until Show solution', async ({ page }) => {
    await page.goto('./#challenge');
    await expect(page.locator('#student-code')).toBeVisible();
    await expect(page.locator('#student-worked')).not.toHaveAttribute('open', '');
    const visible = await page.locator('#challenge').innerText();
    const starter = await page.locator('#student-code').inputValue();
    for (const answer of ['22.5', '85']) {
      expect(visible).not.toContain(answer);
      expect(starter).not.toContain(answer);
    }
    expect(visible).toContain('Can any fixed measurement angle beat that strategy?');
    expect(visible).toContain('measure([0]');
    await page.locator('#student-worked > summary').click();
    await expect(page.locator('#student-worked')).toContainText('22.5°');
    await expect(page.locator('#student-worked')).toContainText('85.355%');
  });

  test('the worked strategy wins 10 fresh games, exposes correct count and QBER, and retires old results', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#challenge');
    expect(await runBatch(page, SOLUTION, 10)).toBe(10);
    const firstId = await page.locator('#student-state').getAttribute('data-run-id');
    await expect(page.locator('#student-trial')).toContainText(/[8-9]\d\d\/1000 guesses were correct/);
    await expect(page.locator('#student-trial')).toContainText(/resends caused \d+\.\d\d% QBER/);
    await expect(page.locator('#student-trial')).toContainText('does not decide the win');
    await expect(page.locator('#student-stat-explanation')).toContainText('1 in 9,176');

    await page.locator('#student-code').fill('def recover(oracle) -> bytes:\n    return bytes(999)\n');
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'retired');
    await expect(page.locator('#student-state')).toHaveAttribute('data-run-id', firstId!);
    await expect(page.locator('#student-state')).toContainText('Run again');
    await page.locator('#student-run').click();
    await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 240_000 });
    expect(await page.locator('#student-state').getAttribute('data-run-id')).not.toBe(firstId);
    await expect(page.locator('#student-state')).toContainText('exactly 1000 bytes, but you sent 999');
    await expect(page.locator('#student-wins')).toHaveText('0');
  });

  test('fails closed on malformed results, oracle misuse and the four-second limit', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#challenge');
    const cases: [string, RegExp][] = [
      ['def recover(oracle) -> bytes:\n    return bytes(999)\n', /exactly 1000 bytes, but you sent 999/],
      ['def recover(oracle) -> bytes:\n    oracle.measure([0])\n    oracle.measure([0])\n    return bytes(1000)\n', /Resend the current photon batch before measuring more/],
      ['def recover(oracle) -> bytes:\n    oracle.resend([0])\n', /Measure a photon batch before choosing its resend angles/],
      ['def recover(oracle) -> bytes:\n    while True:\n        pass\n', /exceeded its 4000 ms time limit/],
    ];
    for (const [source, words] of cases) {
      await page.locator('#student-code').fill(source);
      await page.locator('#student-trials').fill('10');
      const before = await page.locator('#student-state').getAttribute('data-run-id');
      await page.locator('#student-run').click();
      await expect(page.locator('#student-state')).not.toHaveAttribute('data-run-id', before ?? '', { timeout: 240_000 });
      await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'error', { timeout: 240_000 });
      await expect(page.locator('#student-state')).toContainText(words);
      await expect(page.locator('#student-wins')).toHaveText('0');
    }
  });

  for (const mode of ['desktop', '320px phone'] as const) {
    test('Challenge has zero accessibility violations and no overflow / ' + mode, async ({ page }) => {
      if (mode === '320px phone') await page.setViewportSize(NARROW);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('./#challenge');
      await expect(page.locator('#student-code')).toBeVisible();
      await scan(page, 'Challenge / ' + mode);
    });
  }
});
