/**
 * Mechanism mutations for the numerical theorem implementation.
 * A mutant counts as killed only when the named independent fixture actually
 * runs and fails. A syntax/build crash or missing report is not evidence.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const enginePath = resolve(root, 'src/engine.ts');
const original = readFileSync(enginePath, 'utf8');
const output = resolve(root, '.model-mutation-results');
mkdirSync(output, { recursive: true });
const fixtureName = 'published-bound numerical fixtures';
function buildHash(label) {
  const run = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run','build'], {
    cwd:root,encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(label + ': DOES NOT BUILD; not a detected mutation\n' + run.stdout + run.stderr);
  const assets = resolve(root,'dist/assets');
  const names = readdirSync(assets).filter(name => name.endsWith('.js')).sort();
  if (!names.length) throw new Error(label + ': no compiled JavaScript assets');
  const hash = createHash('sha256');
  for (const name of names) hash.update(name).update(readFileSync(resolve(assets,name)));
  return hash.digest('hex');
}
function runFixture(label) {
  const reportPath = resolve(output, label + '.json');
  const run = spawnSync(process.execPath, [
    resolve(root, 'node_modules/vitest/vitest.mjs'), 'run', 'src/engine.test.ts',
    '--testNamePattern=' + fixtureName, '--reporter=json', '--outputFile=' + reportPath,
  ], { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
  if (run.error) throw run.error;
  if (!existsSync(reportPath)) throw new Error(label + ': fixture produced no report; status ' + run.status + '\n' + run.stdout + run.stderr);
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  const fixtures = (report.testResults ?? []).flatMap(suite => suite.assertionResults ?? []);
  const fixture = fixtures.find(item => item.fullName === fixtureName || item.title === fixtureName);
  if (!fixture) throw new Error(label + ': named fixture was not executed');
  return { code: run.status, fixtureStatus: fixture.status };
}
const mutations = [
  { name: 'zero-statistical-penalty', from: 'const mu = Math.sqrt(', to: 'const mu = 0 * Math.sqrt(' },
  { name: 'drop-public-disclosure', from: 'const rawLength = n - entropyCost - leakBits - securityCost;',
    to: 'const rawLength = n - entropyCost - 0 * leakBits - securityCost;' },
];
try {
  const baselineHash = buildHash('baseline');
  const baseline = runFixture('baseline');
  if (baseline.code !== 0 || baseline.fixtureStatus !== 'passed') throw new Error('Baseline independent numerical fixture must pass before mutation');
  for (const mutation of mutations) {
    if (original.split(mutation.from).length !== 2) throw new Error('Mutation anchor must occur exactly once: ' + mutation.name);
    writeFileSync(enginePath, original.replace(mutation.from, mutation.to));
    const mutatedHash = buildHash(mutation.name);
    if (mutatedHash === baselineHash) throw new Error(mutation.name + ': compiled code did not change');
    const result = runFixture(mutation.name);
    if (result.code === 0 || result.fixtureStatus !== 'failed') throw new Error('Mechanism mutation survived or failed outside its fixture: ' + mutation.name);
    console.log('Killed mechanism mutation: ' + mutation.name);
    writeFileSync(enginePath, original);
  }
  if (buildHash('restored') !== baselineHash) throw new Error('Restored source did not reproduce the baseline bundle');
  console.log('2/2 finite-key mechanism mutations killed by independent numerical fixtures; builds and restored bundle verified.');
} finally {
  writeFileSync(enginePath, original);
}
