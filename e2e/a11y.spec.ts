import { test, expect } from '@playwright/test';
import {
  boot, driveAllStates, expectBaselineNotStale, NARROW,
  reportCollected, watchPageErrors,
} from './gate';

/**
 * Honest fleet gate adapted from crypto-lab-schnorr-forge.
 * Both runs use the production build with reduced motion set before navigation.
 * No injected styles, forced visible panels, skipped incomplete results, or
 * contrast exceptions are used.
 */
test.describe('accessibility gate', () => {
  for (const mode of ['desktop', '320px phone'] as const) {
    test('all normal-channel states / dark / ' + mode, async ({ page }, info) => {
      test.setTimeout(330_000);
      expect(process.env.NT_BASELINE_CAPTURE, 'baseline capture cannot replace the strict gate').toBeUndefined();
      if (mode === '320px phone') await page.setViewportSize(NARROW);
      const errors = watchPageErrors(page);
      await boot(page, 'dark');
      await driveAllStates(page, 'dark / ' + mode);
      expect(errors, 'uncaught page errors or console errors').toEqual([]);
      expectBaselineNotStale();
      reportCollected();
      await page.screenshot({
        path: info.outputPath(mode === 'desktop' ? 'desktop-all-stages.png' : 'mobile-all-stages.png'),
        fullPage: true,
      });
    });
  }
});
