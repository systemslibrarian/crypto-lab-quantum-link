import { type Page } from '@playwright/test';
import {
  test, expect, visit, openStage, configureBatch, completeBatch, report, STAGES, stageHash, stagePanel,
} from './fixtures';
import { NARROW, scan } from './gate';

async function runQuietPair(page: Page): Promise<void> {
  await openStage(page, 'eve');
  await page.locator('#run-eve-pair').click();
  await expect(page.locator('#eve-run-status')).toContainText('Both links completed the real pipeline');
  await expect(page.locator('#link-0-signals')).not.toHaveText('—');
  await expect(page.locator('#link-1-signals')).not.toHaveText('—');
}

async function answerCorrectly(page: Page): Promise<void> {
  await page.locator('#prediction-full-eve').selectOption('25');
  await page.locator('#prediction-five-qber').selectOption('cannot');
  await page.locator('#check-eve-predictions').click();
  await expect(page.locator('#eve-full-feedback')).toContainText('Correct.');
  await expect(page.locator('#eve-qber-feedback')).toContainText('Correct.');
}

test('every exhibit has a direct hash link that survives reload and browser Back', async ({ page }) => {
  for (const stage of STAGES) {
    await page.goto('.' + stageHash(stage));
    await expect(page.locator('#tab-' + stage)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(stagePanel(stage))).toBeVisible();
    expect(new URL(page.url()).hash).toBe(stageHash(stage));
    await page.reload();
    await expect(page.locator('#tab-' + stage)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(stagePanel(stage))).toBeVisible();
  }

  await page.goto('./#panel-photon');
  for (const stage of STAGES.slice(1)) {
    await openStage(page, stage);
    expect(new URL(page.url()).hash).toBe(stageHash(stage));
  }
  for (let index = STAGES.length - 1; index > 0; index--) {
    await page.goBack();
    const previous = STAGES[index - 1];
    await expect(page.locator('#tab-' + previous)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(stagePanel(previous))).toBeVisible();
  }
});

test('Eve predictions give specific feedback and require a committed guess before reveal', async ({ page }) => {
  await visit(page);
  await openStage(page, 'eve');
  await expect(page.locator('#eve-guess-0')).toBeDisabled();
  await expect(page.locator('#eve-guess-1')).toBeDisabled();
  await expect(page.locator('#reveal-eve')).toBeDisabled();
  await runQuietPair(page);

  await page.locator('#prediction-full-eve').selectOption('every-wrong');
  await page.locator('#prediction-five-qber').selectOption('yes');
  await page.locator('#check-eve-predictions').click();
  await expect(page.locator('#eve-full-feedback')).toContainText('1/2 × 1/2 = 1/4 = 25%');
  await expect(page.locator('#eve-full-feedback')).toContainText('Not every wrong-basis event becomes an error');
  await expect(page.locator('#eve-qber-feedback')).toContainText('cannot identify its cause');
  await expect(page.locator('#reveal-eve')).toBeDisabled();

  await answerCorrectly(page);
  await expect(page.locator('#reveal-eve')).toBeDisabled();
  await expect(page.locator('#eve-notebook-body tr')).toHaveCount(0);
  await page.locator('#eve-guess-0').check();
  await expect(page.locator('#reveal-eve')).toBeEnabled();
  await page.locator('#reveal-eve').click();
  await expect(page.locator('#eve-reveal-status')).toContainText(/Eve was Link [12]\./);
  await expect(page.locator('#eve-notebook')).toHaveAttribute('open', '');
  await expect(page.locator('#eve-notebook-body tr').first()).toBeVisible();
  await expect(page.locator('#eve-guess-0')).toBeDisabled();
  await expect(page.locator('#reveal-eve')).toBeDisabled();
});

test('neither the DOM, accessible copy nor exported report leaks Eve before the committed reveal', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { seed: 'qa-eve-no-leak' });
  await completeBatch(page);
  await runQuietPair(page);
  const panel = page.locator('#panel-eve');
  await expect(panel).not.toContainText(/Eve was Link [12]/);
  await expect(panel).not.toContainText(/Eve intercept-resend on \d/);
  await expect(panel).not.toContainText(/Ordinary Bob readout noise · \d/);
  await expect(page.locator('#eve-notebook-body tr')).toHaveCount(0);
  const html = await panel.innerHTML();
  expect(html).not.toMatch(/Eve was Link [12]|Eve intercept-resend on \d|Ordinary Bob readout noise · \d/);

  const exported = await report(page);
  expect(exported.data.eveComparison).toEqual({ scenario: 'Quiet pair', revealed: false });
  expect(exported.raw).not.toContain('"evePosition"');
  expect(exported.raw).not.toContain('"model"');
  expect(exported.raw).not.toContain('"seeds"');
  await openStage(page, 'eve');
  await answerCorrectly(page);
  await page.locator('#eve-guess-1').check();
  await page.locator('#reveal-eve').click();
  const revealed = await report(page);
  expect(revealed.data.eveComparison.revealed).toBe(true);
  expect([0, 1]).toContain(revealed.data.eveComparison.evePosition);
  expect(revealed.data.eveComparison.links).toHaveLength(2);
  expect(revealed.data.eveComparison.seeds).toHaveLength(2);
  for (const seeds of revealed.data.eveComparison.seeds) {
    for (const name of ['batch', 'eve', 'cascade', 'extract']) expect(seeds[name]).toMatch(/^[0-9a-f]{32}$/);
  }
  expect(revealed.data.eveComparison.links.map((link: { status: string }) => link.status))
    .toEqual(['ready', 'ready']);
});

test('the revealed notebook records Eve’s actual result, resend state and Bob’s changed bit', async ({ page }) => {
  await visit(page);
  await runQuietPair(page);
  await answerCorrectly(page);
  await page.locator('#eve-guess-0').check();
  await page.locator('#reveal-eve').click();
  await expect(page.locator('#eve-totals')).toContainText('prediction 1.00%');
  await expect(page.locator('#eve-totals')).toContainText('prediction 2.00%');
  const rows = await page.locator('#eve-notebook-body tr').evaluateAll(elements => elements.map(row =>
    Array.from(row.querySelectorAll('td'), cell => cell.textContent?.trim() ?? ''),
  ));
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.length).toBeLessThanOrEqual(250);
  let wrongBasisWithDifferentResult = 0;
  for (const row of rows) {
    expect(row).toHaveLength(8);
    const alice = row[1].match(/^Bit ([01]) · ([ZX])$/);
    expect(alice, 'Alice bit and basis').not.toBeNull();
    const aliceBit = Number(alice![1]);
    const eveBasis = row[2];
    const eveResult = Number(row[3]);
    expect(['Z', 'X']).toContain(eveBasis);
    expect([0, 1]).toContain(eveResult);
    const angle = (eveBasis === 'X' ? 45 : 0) + eveResult * 90;
    expect(row[4]).toBe(`${eveBasis} · bit ${eveResult} · ${angle}°`);
    expect(['Z', 'X']).toContain(row[5]);
    if (row[6] === '—') {
      expect(row[7]).toBe('No detection');
    } else {
      expect([0, 1]).toContain(Number(row[6]));
      expect(row[7]).toBe(Number(row[6]) === aliceBit ? 'No' : 'Yes');
    }
    if (eveBasis !== alice![2] && eveResult !== aliceBit) wrongBasisWithDifferentResult++;
  }
  expect(wrongBasisWithDifferentResult, 'cases where Eve’s result is not Alice’s bit').toBeGreaterThan(0);
});

test('fresh clicks change the observations and place both link cards before the questions', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { seed: 'unchanged-public-seed' });
  await runQuietPair(page);
  const readObservations = () => page.locator('.eve-link').evaluateAll(cards => cards.map(card =>
    ['qber', 'key', 'signals'].map(field => card.querySelector('[id$="-' + field + '"]')?.textContent),
  ));
  const first = await readObservations();
  const ordered = await page.locator('#run-eve-pair').evaluate(button => {
    const links = document.querySelector('.eve-links')!;
    const questions = document.querySelector('#panel-eve .prediction-box')!;
    return Boolean(
      button.compareDocumentPosition(links) & Node.DOCUMENT_POSITION_FOLLOWING &&
      links.compareDocumentPosition(questions) & Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
  expect(ordered).toBe(true);
  await expect(page.locator('.eve-links')).toBeVisible();
  await page.locator('#run-eve-pair').click();
  await expect(page.locator('#eve-run-status')).toContainText('Both links completed the real pipeline');
  expect(await readObservations()).not.toEqual(first);
});

test('the loud pair reports Eve’s actual extraction status after reveal', async ({ page }) => {
  await visit(page);
  await configureBatch(page, { seed: 'qa-loud-status' });
  await completeBatch(page);
  await openStage(page, 'eve');
  await page.locator('[data-eve-scenario="loud"]').click();
  await page.locator('#run-eve-pair').click();
  await expect(page.locator('#eve-run-status')).toContainText('Both links completed the real pipeline');
  await answerCorrectly(page);
  await page.locator('#eve-guess-0').check();
  await page.locator('#reveal-eve').click();
  const revealed = await report(page);
  const position = revealed.data.eveComparison.evePosition;
  const status = revealed.data.eveComparison.links[position].status;
  const messages: Record<string, string> = {
    'excessive-errors': 'Stopped early: observed test error exceeds the preselected tolerance.',
    'insufficient-statistics': 'Stopped early: the precommitted key and test quotas were not both reached.',
    'leakage-cap-exceeded': 'Stopped early: reconciliation exceeded its precommitted disclosure cap; no key released.',
    'agreement-failed': 'Stopped early: independent confirmation tags disagree; no key released.',
    'budget-empty': 'Acquisition and reconciliation completed; zero key fits under the fixed finite-key bound.',
    ready: 'Acquisition, reconciliation and confirmation passed.',
  };
  expect(messages[status], `known extraction status: ${status}`).toBeDefined();
  await expect(page.locator(`#link-${position}-status`)).toHaveText(messages[status]!);
});

test('the single-photon player demonstrates all four intercept-resend cases', async ({ page }) => {
  await visit(page);
  await openStage(page, 'eve');
  await page.locator('#panel-eve details').filter({ hasText: 'Play Eve on one photon' }).locator(':scope > summary').click();
  const cases = [
    ['right', /Right basis: Eve measures Z and gets 0, resends Z bit 0 \(0°\), and Bob’s Z result is 0/],
    ['wrong', /Wrong basis: Eve measures X and gets 1, resends X bit 1 \(135°\), and Bob’s Z result is 1.*Alice’s 0 became Bob’s 1/],
    ['lucky', /Wrong basis, lucky Bob: Eve measures X and gets 0, resends X bit 0 \(45°\), and Bob’s Z result is 0.*by luck/],
    ['safe', /Not intercepted: Eve has no measurement and no new state/],
  ] as const;
  for (const [name, result] of cases) {
    await page.locator(`[data-eve-play="${name}"]`).click();
    await expect(page.locator('#eve-play-result')).toHaveText(result);
  }
});

for (const mode of ['desktop', '320px phone'] as const) {
  test('Eve hidden and revealed states have zero accessibility violations / ' + mode, async ({ page }) => {
    if (mode === '320px phone') await page.setViewportSize(NARROW);
    await visit(page);
    await runQuietPair(page);
    await answerCorrectly(page);
    await scan(page, 'Eve / ' + mode + ' / hidden identity');
    await page.locator('#eve-guess-0').check();
    await page.locator('#reveal-eve').click();
    await scan(page, 'Eve / ' + mode + ' / revealed notebook');
  });
}
