import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

// Preserve the original suite as a regression boundary through the Vite migration.
const result = spawnSync(process.execPath, [
  '--test', '--test-reporter=tap', '--test-timeout=30000', 'engine.test.mjs'
], { encoding: 'utf8', timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
const output = result.stdout ?? '';
process.stdout.write(output);
process.stderr.write(result.stderr ?? '');
mkdirSync('.artifacts', { recursive: true });
writeFileSync('.artifacts/legacy.tap', output);
if (result.error) throw result.error;
if (result.status !== 0) throw new Error('The original engine regression suite failed.');
const count = Number(output.match(/^# tests (\d+)\s*$/m)?.[1]);
if (count !== 20) throw new Error('Expected all 20 original engine tests; observed ' + count + '.');
console.log('Original engine regression tests: ' + count + ' passed.');
