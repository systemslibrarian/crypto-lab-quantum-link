import { readFileSync } from 'node:fs';

const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (!Number.isInteger(report.numTotalTests) || report.numTotalTests < 1) {
  throw new Error('The unit gate must execute a nonzero number of tests.');
}
if (report.numFailedTests !== 0 || report.numPassedTests !== report.numTotalTests ||
    (report.numPendingTests ?? 0) !== 0 || (report.numTodoTests ?? 0) !== 0 ||
    report.success !== true) {
  throw new Error('Every collected unit test must run and pass; skipped tests do not satisfy the gate.');
}
console.log('Unit gate verified ' + report.numPassedTests + ' passing tests, with no skipped tests.');
