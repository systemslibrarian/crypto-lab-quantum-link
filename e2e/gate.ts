/**
 * Quantum Link state driver and fleet accessibility gate.
 * Oracle implementations are copied from crypto-lab-schnorr-forge.
 * Only the lab-specific boot and state driver are replaced. Every scan retains
 * WCAG A/AA, landmark, incomplete-result, arithmetic contrast, nontext contrast,
 * semantic control-name, invisible-focus, scroll reachability and reflow checks.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { auditContrast, formatContrastFailures } from './contrast';
import { auditControlNames, formatControlNameFailures } from './control-names';
import { auditNonText } from './nontext';
import { NONTEXT_BASELINE } from './nontext-baseline';
import { assertThisLab } from './identity';
import { configureBatch, completeBatch, openStage, openDisclosures, numeric } from './actions';

export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

export const NARROW = { width: 320, height: 800 };

export async function settle(page: Page, budgetMs = 4000): Promise<void> {
  await page.waitForFunction(
    (budget: number) => {
      const w = window as unknown as { __quietFrames?: number; __settleStart?: number };
      if (w.__settleStart === undefined) w.__settleStart = performance.now();
      const done = (): boolean => {
        w.__quietFrames = 0;
        w.__settleStart = undefined;
        return true;
      };
      const running = document.getAnimations().filter((a) => {
        if (a.playState !== 'running') return false;
        const timing = a.effect?.getComputedTiming?.();
        // An infinite decorative animation never drains; waiting on it hangs.
        return timing?.iterations !== Infinity;
      });
      w.__quietFrames = running.length === 0 ? (w.__quietFrames ?? 0) + 1 : 0;
      if (w.__quietFrames >= 6) return done();
      if (performance.now() - (w.__settleStart ?? 0) > budget) return done();
      return false;
    },
    budgetMs,
    { timeout: 20_000, polling: 'raf' }
  );
}

async function expectNotBlank(page: Page, label: string): Promise<void> {
  const invisible = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const own = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join('')
        .trim();
      if (!own) continue;
      // Deliberately hidden subtrees are not "blank", they are closed.
      if (!(el as HTMLElement).checkVisibility?.({ checkVisibilityCSS: true })) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      let effective = 1;
      let node: Element | null = el;
      while (node) {
        effective *= parseFloat(getComputedStyle(node).opacity);
        node = node.parentElement;
      }
      if (effective === 0) {
        out.push(`${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').trim()}`);
      }
    }
    return Array.from(new Set(out));
  });
  expect(invisible, `no visible text may render at opacity 0 in state: ${label}`).toEqual([]);
}

export function watchPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  return errors;
}

export async function assertSingleBanner(page: Page): Promise<void> {
  const banners = await page.evaluate(() => {
    const scoped = new Set(['MAIN', 'ARTICLE', 'ASIDE', 'NAV', 'SECTION']);
    const isBanner = (el: Element): boolean => {
      if (el.getAttribute('role') === 'banner') return true;
      if (el.tagName !== 'HEADER') return false;
      if (el.getAttribute('role')) return false; // explicit non-banner role wins
      for (let p = el.parentElement; p; p = p.parentElement) if (scoped.has(p.tagName)) return false;
      return true;
    };
    return [...document.querySelectorAll('header,[role="banner"]')].filter(isBanner).length;
  });
  expect(banners, 'exactly one banner landmark').toBe(1);
}

export async function assertListSemantics(page: Page): Promise<void> {
  const broken = await page.$$eval('ul[role], ol[role]', (els) =>
    els
      .filter((e) => e.getAttribute('role') !== 'list' || e.children.length === 0)
      .map(
        (e) =>
          `${e.tagName.toLowerCase()}[role=${e.getAttribute('role')}] with ${e.children.length} children`
      )
  );
  expect(
    broken,
    'an explicit non-list role on a list deletes its semantics; an empty role="list" fails aria-required-children'
  ).toEqual([]);
}

/** Structural setup shared by all browser suites; product copy lives in claims.spec.ts. */
export async function boot(page: Page, theme: 'dark' | 'light' = 'dark'): Promise<void> {
  page.setDefaultTimeout(15_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await assertThisLab(page, '.');
  expect(
    await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches),
    'Reduced motion must actually be active before the page is scanned',
  ).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await assertSingleBanner(page);
  await assertListSemantics(page);
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.getByRole('tab')).toHaveCount(8);
  await expect(page.locator('a.cl-skip-link')).toHaveAttribute('href', '#app');
  await expect(page.locator('#app')).toHaveCount(1);
  await expect(page.locator('#view-full')).not.toBeChecked();
  await expect(page.locator('#tab-photon')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#panel-photon')).toBeVisible();
  await expect(page.locator('#prepare-photon')).toBeVisible();
  await expect(page.locator('#run-experiment')).toBeVisible();
  for (const control of ['#manual-alice-bit', '#manual-alice-basis', '#manual-bob-basis']) {
    await expect(page.locator(control)).toBeVisible();
  }
  for (const name of ['experiment', 'evidence', 'reconcile', 'key', 'eve', 'message']) {
    await expect(page.locator('#panel-' + name)).toBeHidden();
  }
  await expect(page.locator('#challenge')).toBeHidden();
  await expect(page.locator(
    '#theme-toggle, #themeToggle, .theme-toggle, .theme-toggle-btn, [data-theme-toggle], #cl-theme-toggle',
  )).toHaveCount(0);
  await settle(page);
  await expectNotBlank(page, theme + ' first paint');
}

export async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    if (doc.scrollWidth <= doc.clientWidth) return null;

    // Only elements that actually push the DOCUMENT sideways are culprits. A
    // wide box inside an `overflow: auto` wrapper has a huge bounding rect but
    // is clipped by its scroller and contributes nothing to the document's
    // scroll width — naming it sends you off fixing the wrong element.
    const clipped = (el: Element): boolean => {
      // An absolutely positioned box is clipped by its CONTAINING BLOCK, not by
      // the nearest scroller, so skip ancestors that do not establish one.
      const pos = getComputedStyle(el).position;
      if (pos === 'fixed') return false;
      let needPositioned = pos === 'absolute';
      let n = el.parentElement;
      while (n && n !== doc) {
        const style = getComputedStyle(n);
        if (needPositioned) {
          if (
            style.position === 'static' &&
            style.transform === 'none' &&
            style.filter === 'none' &&
            style.perspective === 'none' &&
            !style.contain.includes('paint') &&
            !style.contain.includes('layout')
          ) {
            n = n.parentElement;
            continue;
          }
          needPositioned = false;
        }
        const ox = style.overflowX;
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
        n = n.parentElement;
      }
      return false;
    };

    const over = Array.from(document.querySelectorAll('body *'))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter((x) => x.r.width > 0 && x.r.right > doc.clientWidth + 1)
      .sort((a, b) => b.r.right - a.r.right);
    const widest = over.filter((x) => !clipped(x.el))[0] ?? over[0];
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      widest: widest
        ? `${clipped(widest.el) ? '[clipped] ' : ''}${widest.el.tagName.toLowerCase()}${widest.el.id ? '#' + widest.el.id : ''}` +
          `${widest.el.getAttribute('class') ? '.' + widest.el.getAttribute('class')!.trim().split(/\s+/).join('.') : ''}` +
          ` @${Math.round(widest.r.width)}px right=${Math.round(widest.r.right)}`
        : '(none identified)',
    };
  });
  expect(overflow, `page must not scroll horizontally in state: ${label}`).toBeNull();
}

export async function expectScrollersReachable(page: Page, label: string): Promise<void> {
  const unreachable = await page.evaluate(() => {
    const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';
    return Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
      .filter((el) => {
        const cs = getComputedStyle(el);
        return ['auto', 'scroll'].includes(cs.overflowX) || ['auto', 'scroll'].includes(cs.overflowY);
      })
      .filter((el) => el.tabIndex < 0 && !el.querySelector(FOCUSABLE))
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').trim()}` +
          ` (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight})`
      );
  });
  expect(
    Array.from(new Set(unreachable)),
    `scrolling regions with no keyboard route in state: ${label}`
  ).toEqual([]);
}

export async function expectNoInvisibleFocusTargets(page: Page, label: string): Promise<void> {
  const bad = await page.evaluate(() => {
    const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE))) {
      if (el.tabIndex < 0) continue;
      // display:none / visibility:hidden already remove it from the tab order.
      if (!el.checkVisibility?.({ checkVisibilityCSS: true })) continue;
      let effective = 1;
      for (let n: Element | null = el; n; n = n.parentElement) {
        effective *= parseFloat(getComputedStyle(n).opacity);
      }
      const r = el.getBoundingClientRect();
      if (effective !== 0 && r.width > 0 && r.height > 0) continue;
      // Confirm it really is reachable rather than inferring it.
      const before = document.activeElement;
      el.focus();
      const took = document.activeElement === el;
      (before as HTMLElement | null)?.focus?.();
      if (took) {
        out.push(
          `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${(el.getAttribute('class') ?? '').trim()}` +
            ` (opacity ${effective}, ${Math.round(r.width)}x${Math.round(r.height)})`
        );
      }
    }
    return Array.from(new Set(out));
  });
  expect(bad, `focusable elements that paint nothing in state: ${label}`).toEqual([]);
}

const COLLECTING = !!process.env.A11Y_COLLECT;
const collected: string[] = [];

function record(entry: string): void {
  collected.push(entry);
  // Printed as it happens, not only at the end: a hard assertion later in the
  // drive would otherwise abort the test before anything collected so far was
  // ever shown.
  console.log(`\n[A11Y_COLLECT #${collected.length}] ${entry}`);
}

export function softExpect(actual: unknown, message: string, expected: unknown): void {
  if (!COLLECTING) {
    expect(actual, message).toEqual(expected);
    return;
  }
  try {
    expect(actual, message).toEqual(expected);
  } catch {
    record(`${message}\n  ${JSON.stringify(actual, null, 2)}`);
  }
}

export function reportCollected(): void {
  if (!COLLECTING) return;
  expect(collected, `A11Y_COLLECT recorded ${collected.length} failure(s)`).toEqual([]);
}

async function soft(fn: () => Promise<void>): Promise<void> {
  if (!COLLECTING) return fn();
  try {
    await fn();
  } catch (e) {
    // Generous, not 900: a truncated oracle dump is how a second and third
    // finding in the same state get missed on a collection pass.
    record(String(e).slice(0, 6000));
  }
}

const nonTextSeen = new Set<string>();

export async function expectNoNewNonTextFailures(page: Page, label: string): Promise<void> {
  const found = await auditNonText(page);
  // Capture mode: emit every finding and assert nothing, so a baseline can be
  // generated by the SAME path that checks it.
  if (process.env.NT_BASELINE_CAPTURE) {
    for (const f of found) {
      console.log(`NTCAP|${f.kind}|${f.selector}|${f.ratio}|${f.required}|${/POSITIONED/.test(f.detail)}`);
    }
    return;
  }
  const problems: string[] = [];
  for (const f of found) {
    const key = `${f.kind}|${f.selector}`;
    nonTextSeen.add(key);
    const base = NONTEXT_BASELINE[key];
    if (!base) {
      problems.push(`NEW ${f.ratio}:1 (needs ${f.required}:1) [${f.kind}] ${f.selector} — ${f.detail}`);
    } else if (f.ratio < base.ratio - 0.01) {
      problems.push(`WORSE ${f.selector}: ${f.ratio}:1, baseline recorded ${base.ratio}:1`);
    }
  }
  expect(problems, `new or worsened non-text contrast in state: ${label}`).toEqual([]);
}

export function expectBaselineNotStale(): void {
  const unseen = Object.keys(NONTEXT_BASELINE).filter((k) => !nonTextSeen.has(k));
  expect(
    unseen,
    'baselined non-text findings that no longer appear — delete them from nontext-baseline.ts (or restore the drive state that showed them)'
  ).toEqual([]);
}

export async function scan(page: Page, label: string): Promise<void> {
  await settle(page);
  await expectNotBlank(page, label);
  // TWO axe runs, deliberately, and this is not a style choice.
  //
  // `AxeBuilder.withTags()` and `AxeBuilder.withRules()` both write the same
  // `options.runOnly` field, so the second call SILENTLY REPLACES the first —
  // the axe-core/playwright source says so in as many words on `withRules`
  // ("Cannot be used with AxeBuilder#withTags"). Chained as
  // `.withTags(TAGS).withRules([...4 landmark rules])`, axe runs those FOUR
  // best-practice rules and NOT ONE WCAG RULE, while a green result reads
  // exactly like a full A/AA pass. Keeping the scans separate prevents the
  // landmark run from replacing the WCAG rule selection.
  //
  // The landmark rules are best-practice checks outside the WCAG tag selection.
  // They cover the shared banner, main experiment, related navigation and footer.
  const wcag = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const landmarks = await new AxeBuilder({ page })
    .withRules([
      'landmark-no-duplicate-banner',
      'landmark-unique',
      'landmark-one-main',
      'landmark-complementary-is-top-level',
    ])
    .analyze();
  const results = {
    violations: [...wcag.violations, ...landmarks.violations],
    incomplete: [...wcag.incomplete, ...landmarks.incomplete],
  };

  const violations = results.violations.map((v) => ({
    state: label,
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 8),
  }));
  softExpect(violations, `axe violations in state: ${label}`, []);

  // The `incomplete` bucket is asserted, not skimmed. `aria-prohibited-attr`
  // and `aria-required-children` appear ONLY here — never in `violations` — so
  // a gate that ignores this bucket cannot see either. Only `color-contrast`
  // is allowed to remain, and only because the arithmetic walk below judges
  // those ratios for real; no other rule is filtered out.
  const unexplainedIncomplete = results.incomplete
    .filter((v) => v.id !== 'color-contrast')
    .map((v) => ({
      state: label,
      id: v.id,
      nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 8),
    }));
  softExpect(unexplainedIncomplete, `axe incomplete results in state: ${label}`, []);

  const contrast = Array.from(new Set(formatContrastFailures(await auditContrast(page))));
  softExpect(contrast, `measured contrast failures in state: ${label}`, []);

  // axe's `label` rule accepts a bare `placeholder` as an accessible name, so a
  // deleted label can leave this gate green. See `control-names.ts`.
  const unnamed = formatControlNameFailures(await auditControlNames(page));
  softExpect(unnamed, `form controls named only by placeholder/title in state: ${label}`, []);

  // The aria-hidden walk, exemption lifted — axe skips this text entirely and
  // the default walk honours the same boundary, so this second call is the
  // ONLY thing that ever measures it. See `contrast.ts` for the inventory.
  const hiddenContrast = Array.from(
    new Set(
      formatContrastFailures(
        await auditContrast(page, '[aria-hidden="true"], [aria-hidden="true"] *', true)
      )
    )
  );
  softExpect(hiddenContrast, `measured aria-hidden contrast failures in state: ${label}`, []);

  await soft(() => expectNoNewNonTextFailures(page, label));
  await soft(() => expectScrollersReachable(page, label));
  await soft(() => expectNamedScrollRegions(page, label));
  await soft(() => expectNoInvisibleFocusTargets(page, label));
  await soft(() => expectNoHorizontalOverflow(page, label));
}

/** Tables and long outputs expose an independently focusable, named scroll region. */
export async function expectNamedScrollRegions(page: Page, label: string): Promise<void> {
  const failures = await page.evaluate(() => {
    const failures: string[] = [];
    for (const element of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      if (element.matches('textarea, input, select')) continue;
      if (!element.checkVisibility({ checkVisibilityCSS: true })) continue;
      const style = getComputedStyle(element);
      const horizontal = ['auto', 'scroll'].includes(style.overflowX) && element.scrollWidth > element.clientWidth + 1;
      const vertical = ['auto', 'scroll'].includes(style.overflowY) && element.scrollHeight > element.clientHeight + 1;
      if (!horizontal && !vertical) continue;
      const labels = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
      const named = !!element.getAttribute('aria-label')?.trim() ||
        labels.some(id => !!document.getElementById(id)?.textContent?.trim());
      const role = element.getAttribute('role');
      if (element.tabIndex >= 0 && named && (role === 'region' || role === 'group')) continue;
      failures.push(element.tagName.toLowerCase() + (element.id ? '#' + element.id : '.' + element.className));
    }
    return failures;
  });
  expect(failures, 'independently focusable and named scroll regions: ' + label).toEqual([]);
}

/**
 * Drive only normal-channel teaching states with real controls. The closed
 * arrival view, every stage, prediction feedback, disclosed records, zero and
 * positive budgets, and delivery/refusal states all reach the same full oracle.
 */
export async function driveAllStates(page: Page, theme: string): Promise<void> {
  const scanAt = (label: string) => scan(page, theme + ' / ' + label);

  await scanAt('arrival: one stage, no simulated batch, disclosures closed');
  await page.keyboard.press('Tab');
  await expect(page.locator('a.cl-skip-link')).toBeFocused();
  await scanAt('skip link focused');
  await page.locator('#prepare-photon').hover();
  await page.locator('#prepare-photon').focus();
  await scanAt('primary bench action hovered and focused');

  await page.locator('#manual-alice-bit').selectOption('1');
  await page.locator('#manual-alice-basis').selectOption('1');
  await page.locator('#manual-bob-basis').selectOption('1');
  await page.locator('#prepare-photon').click();
  await expect(page.locator('#photon-next')).toBeEnabled();
  await scanAt('manual photon prepared');
  await page.locator('#photon-next').click();
  await scanAt('manual photon transmission stage');
  await page.locator('#photon-next').click();
  await page.locator('#photon-next').click();
  await openDisclosures(page, '#panel-photon');
  await scanAt('matching-basis measurement with physics and prediction disclosures open');
  await page.locator('#prediction-measurement').selectOption('equal');
  await page.locator('#check-measurement').click();
  await expect(page.locator('#mission-measure')).toHaveAttribute('data-complete', 'false');
  await scanAt('measurement prediction incorrect feedback');
  await page.locator('#prediction-measurement').selectOption('certain');
  await page.locator('#check-measurement').click();
  await expect(page.locator('#mission-measure')).toHaveAttribute('data-complete', 'true');
  await scanAt('measurement prediction correct feedback');
  await page.locator('#manual-alice-basis').selectOption('0');
  await page.locator('#prepare-photon').click();
  for (let i = 0; i < 3; i++) await page.locator('#photon-next').click();
  await scanAt('incompatible-basis manual measurement');

  await page.locator('#run-experiment').click();
  await expect(page.locator('#panel-experiment')).toBeVisible();
  await scanAt('batch settings first, newly prepared batch paused');
  const before = await page.locator('#count-transmitted').innerText();
  await page.locator('#play-toggle').click();
  await expect(page.locator('#play-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#count-transmitted')).not.toHaveText(before);
  await page.locator('#play-toggle').click();
  await expect(page.locator('#play-toggle')).toHaveAttribute('aria-pressed', 'false');
  await scanAt('batch paused after real playback advances the observation');
  await page.locator('#finish-run').click();
  await expect(page.locator('#finish-run')).toBeDisabled();
  await openDisclosures(page, '#panel-experiment');
  await scanAt('completed default batch and precommitted-plan disclosure');

  await openStage(page, 'evidence');
  await scanAt('observed sample with evidence disclosures closed');
  await openDisclosures(page, '#panel-evidence');
  await page.locator('#repeat-runs').click();
  await expect(page.locator('#experiment-body tr')).toHaveCount(20);
  await page.locator('#save-run-a').click();
  await page.locator('#save-run-b').click();
  await page.locator('#ledger-prev').click();
  await expect(page.locator('#ledger-next')).toBeEnabled();
  await scanAt('public transcript, paged private ledger, repetitions and comparison open');
  await page.locator('#ledger-filter').selectOption('sampled');
  await scanAt('X-test ledger filter');
  await page.locator('#prediction-sifting').selectOption('compatible');
  await page.locator('#check-sifting').click();
  await expect(page.locator('#mission-sift')).toHaveAttribute('data-complete', 'false');
  await scanAt('sifting prediction incorrect feedback');
  await page.locator('#prediction-sifting').selectOption('key-basis');
  await page.locator('#check-sifting').click();
  await expect(page.locator('#mission-sift')).toHaveAttribute('data-complete', 'true');
  await scanAt('sifting prediction correct feedback');

  await openStage(page, 'reconcile');
  await scanAt('default acquisition or reconciliation readiness status');
  await openStage(page, 'key');
  await scanAt('zero model budget and recommendation');
  await page.locator('#prediction-scaling').selectOption('exactly-double');
  await page.locator('#check-scaling').click();
  await expect(page.locator('#planning-results')).toBeVisible();
  await expect(page.locator('#mission-scale')).toHaveAttribute('data-complete', 'false');
  await scanAt('incorrect scaling prediction and forecast revealed');
  await page.locator('#prediction-scaling').selectOption('depends');
  await page.locator('#check-scaling').click();
  await expect(page.locator('#mission-scale')).toHaveAttribute('data-complete', 'true');
  await scanAt('correct scaling explanation');
  await page.locator('#recommend-signals').click();
  await expect(page.locator('#panel-experiment')).toBeVisible();
  await page.locator('#key-target').fill('');
  await expect(page.locator('#key-target')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#run-batch')).toBeDisabled();
  await scanAt('invalid explicit key target, explanation and disabled acquisition');

  await configureBatch(page, { cap: 32768, n: 7372, k: 7372, seed: 'qa-positive-finite-key' });
  await completeBatch(page);
  await openStage(page, 'reconcile');
  await expect(page.locator('#reconcile-button')).toBeEnabled();
  await page.locator('#reconcile-button').click();
  await openDisclosures(page, '#panel-reconcile');
  await scanAt('reconciled strings with counted public disclosure and Cascade trace');
  await openStage(page, 'key');
  await expect(page.locator('#distill-button')).toBeEnabled();
  await scanAt('positive theoretical budget before agreement confirmation');
  await page.locator('#distill-button').click();
  await expect(page.locator('#distill-button')).toBeDisabled();
  await openDisclosures(page, '#panel-key');
  await scanAt('confirmed extracted teaching output and proof assumptions');
  await openStage(page, 'message');
  const balance = await numeric(page, '#key-balance');
  expect(balance).toBeGreaterThanOrEqual(88);
  await scanAt('message ready with unused pad balance');
  await page.locator('#message-input').fill('X'.repeat(Math.floor(balance / 8) + 1));
  await expect(page.locator('#send-message')).toBeEnabled();
  await page.locator('#send-message').click();
  await scanAt('insufficient-pad refusal');
  await page.locator('#message-input').fill('GOD IS LOVE');
  await page.locator('#send-message').click();
  await expect(page.locator('#mission-deliver')).toHaveAttribute('data-complete', 'true');
  await scanAt('message delivered and pad budget consumed');
  await page.locator('#flip-ciphertext').click();
  await expect(page.locator('#delivery-verdict')).toHaveText('DELIVERED, AND ALTERED');
  await expect(page.locator('#alteration-explanation')).toBeVisible();
  await scanAt('ciphertext altered in transit with all existing checks still passing');

  await openStage(page, 'eve');
  await page.locator('#run-eve-pair').click();
  await expect(page.locator('#eve-run-status')).toContainText('Both links completed the real pipeline');
  await page.locator('#prediction-full-eve').selectOption('25');
  await page.locator('#prediction-five-qber').selectOption('cannot');
  await page.locator('#check-eve-predictions').click();
  await page.locator('#eve-guess-0').check();
  await scanAt('Eve comparison with predictions checked and identity still hidden');
  await page.locator('#reveal-eve').click();
  await expect(page.locator('#eve-notebook')).toHaveAttribute('open', '');
  await scanAt('Eve identity and instructor notebook revealed after committed guess');

  await openStage(page, 'challenge');
  await expect(page.locator('#student-code')).toBeVisible();
  await scanAt('shared Python recovery Challenge');

  await page.locator('#view-full').check();
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(8);
  await openDisclosures(page);
  await expect(page.locator('details:not([open]) > summary:visible')).toHaveCount(0);
  await scanAt('all eight stages and all disclosures open through their real controls');
}
