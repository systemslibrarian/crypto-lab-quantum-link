import { readFileSync } from 'node:fs';

const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const stats = report.stats;
if (!stats || !Number.isInteger(stats.expected) || stats.expected < 1) {
  throw new Error('The browser gate must execute a nonzero number of passing tests.');
}
if (stats.unexpected !== 0 || stats.skipped !== 0 || stats.flaky !== 0 ||
    (report.errors?.length ?? 0) !== 0) {
  throw new Error('Every collected browser test must pass without skips, unexpected failures, or retry-only passes.');
}
console.log('Browser gate verified ' + stats.expected + ' passing tests, with no skipped tests.');
