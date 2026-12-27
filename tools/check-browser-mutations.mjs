import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { resolve, relative, join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

/**
 * Source mutations against the production browser build.
 *
 * Every mutant has its own passing baseline in this invocation, a unique
 * source edit, a successful build with a changed bundle, and a named owning
 * assertion failure. A build/launch/zero-test failure is never a kill.
 * Finally restores source AND rebuilds/compares the production dist tree,
 * since the Pages job uploads that tree after this command.
 */
const root = process.cwd();
const output = resolve(root, 'test-results/browser-mutations');
await mkdir(output, { recursive: true });
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const observations = [];
const mutations = [
  {
    id: 'body-text-contrast',
    file: 'src/styles.css',
    before: '--text:#edf6f5',
    after: '--text:#102631',
    spec: 'e2e/a11y.spec.ts',
    title: 'all normal-channel states / dark / desktop',
    finding: /axe violations|measured (?:aria-hidden )?contrast failures/,
  },
  {
    id: 'public-seed-limitation-omitted',
    file: 'index.html',
    before: 'Even if the model permits output, a public replay seed makes every teaching key reproducible. Successful checks here do not establish real secrecy.',
    after: 'The model permits output after its checks pass.',
    spec: 'e2e/claims.spec.ts',
    title: 'a successful extraction still visibly disclaims secrecy of public-seed output',
    finding: /public replay seed|real secrecy/,
  },
  {
    id: 'altered-message-warning-removed',
    file: 'src/main.ts',
    before: "text('alteration-explanation','This one-time pad does not detect changes. Every check it performs still passes because none checks integrity. The altered plaintext is delivered with no warning from the encryption scheme.');",
    after: "text('alteration-explanation','');",
    spec: 'e2e/claims.spec.ts',
    title: 'flipping one ciphertext bit delivers altered plaintext while every delivery check still passes',
    finding: /This one-time pad does not detect changes/,
  },
  {
    id: 'unchanged-settings-guard-removed',
    file: 'src/main.ts',
    before: '  if (next===lastInputs) return;',
    after: '  // Mutation probe: unchanged settings now retire evidence.',
    spec: 'e2e/claims.spec.ts',
    title: 'unchanged controls preserve evidence while real changes retire it with an explanation',
    finding: /Expected:\s*2047[\s\S]*Received:\s*0/,
  },
  {
    id: 'play-eve-ignores-wrong-resend-state',
    file: 'src/eve.ts',
    before: 'const resent = preparePhoton({id:photon.id, aliceBit:result, aliceBasis:basisIndex, bobBasis:0});',
    after: 'const resent = preparePhoton({id:photon.id, aliceBit:photon.bit, aliceBasis:photon.basisIndex, bobBasis:0});',
    spec: 'e2e/eve.spec.ts',
    title: 'the single-photon player demonstrates all four intercept-resend cases',
    finding: /Wrong basis: Eve measures X and gets 1, resends X bit 1/,
  },
];

const digest = content => createHash('sha256').update(content).digest('hex');
const escapeRegex = value => Array.from(value, ch =>
  '\\^$.*+?()[]{}|'.includes(ch) ? '\\' + ch : ch).join('');
const stripColor = value => value.replace(/\u001b\[[0-9;]*m/g, '');

async function bundleHash() {
  const directory = resolve(root, 'dist');
  const paths = [];
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) paths.push(path);
    }
  }
  await walk(directory);
  if (!paths.some(path => relative(directory, path) === 'index.html')) {
    throw new Error('Production dist/index.html is missing');
  }
  if (!paths.some(path => path.endsWith('.js')) || !paths.some(path => path.endsWith('.css'))) {
    throw new Error('Production JavaScript or CSS is missing from dist');
  }
  const hash = createHash('sha256');
  for (const path of paths.sort()) {
    hash.update(relative(directory, path).split('\\').join('/'));
    hash.update('\0');
    hash.update(await readFile(path));
    hash.update('\0');
  }
  return hash.digest('hex');
}

async function command(executable, args, logName, env = {}, timeout = 420_000) {
  const result = spawnSync(executable, args, {
    cwd: root,
    env: { ...process.env, ...env, CI: 'true' },
    encoding: 'utf8',
    timeout,
    maxBuffer: 16 * 1024 * 1024,
  });
  await writeFile(resolve(output, logName + '.log'),
    (result.stdout ?? '') + '\n' + (result.stderr ?? '') + (result.error ? '\n' + result.error.stack : ''));
  if (result.error || result.signal) {
    throw new Error(logName + ' did not finish normally: ' + (result.error?.message ?? result.signal));
  }
  return result.status;
}

async function build(label) {
  const status = await command(npm, ['run', 'build'], label + '-build', {}, 180_000);
  if (status !== 0) throw new Error(label + ': build failed; this is not a mutation kill');
  return bundleHash();
}

function testsIn(report) {
  const tests = [];
  function walk(suite) {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) tests.push({ title: spec.title, ...test });
    }
    for (const child of suite.suites ?? []) walk(child);
  }
  for (const suite of report.suites ?? []) walk(suite);
  return tests;
}

async function owningTest(mutation, phase) {
  const folder = resolve(output, mutation.id, phase);
  await mkdir(folder, { recursive: true });
  const reportFile = resolve(folder, 'results.json');
  const status = await command(npx, [
    'playwright', 'test', mutation.spec, '--grep', escapeRegex(mutation.title),
    '--project=chromium', '--workers=1', '--retries=0',
    '--reporter=json,list', '--output=' + resolve(folder, 'artifacts'),
  ], mutation.id + '-' + phase, { PLAYWRIGHT_JSON_OUTPUT_FILE: reportFile });
  const result = JSON.parse(await readFile(reportFile, 'utf8'));
  const tests = testsIn(result);
  if (tests.length !== 1 || tests[0].title !== mutation.title) {
    throw new Error(mutation.id + ': expected exactly the named owning test; found ' + tests.length);
  }
  if ((result.errors ?? []).length || result.stats.skipped || result.stats.flaky ||
      tests[0].results.some(run => run.status === 'skipped' || run.status === 'timedOut' || run.status === 'interrupted')) {
    throw new Error(mutation.id + ': infrastructure, skip, retry, or timeout is not a valid mutation result');
  }
  const messages = stripColor(tests[0].results.flatMap(run =>
    (run.errors ?? []).map(error => error.message ?? error.stack ?? '')).join('\n'));
  return { status, stats: result.stats, test: tests[0], messages };
}

let failure;
try {
  for (const mutation of mutations) {
    const target = resolve(root, mutation.file);
    const original = await readFile(target, 'utf8');
    if (original.split(mutation.before).length - 1 !== 1) {
      throw new Error(mutation.id + ': source anchor must occur exactly once');
    }
    const edited = original.replace(mutation.before, mutation.after);
    if (edited === original) throw new Error(mutation.id + ': source did not change');
    const row = {
      id: mutation.id, file: mutation.file, owningTest: mutation.title,
      sourceBefore: digest(original), sourceMutated: digest(edited),
      baselinePassed: false, buildSucceeded: false, killed: false,
      sourceRestored: false, bundleRestored: false,
    };
    observations.push(row);
    let baselineBundle;
    try {
      baselineBundle = await build(mutation.id + '-baseline');
      row.bundleBefore = baselineBundle;
      const baseline = await owningTest(mutation, 'baseline');
      if (baseline.status !== 0 || baseline.stats.expected !== 1 || baseline.stats.unexpected !== 0 ||
          baseline.test.results.length !== 1 || baseline.test.results[0].status !== 'passed') {
        throw new Error(mutation.id + ': the owning baseline did not pass');
      }
      if (await bundleHash() !== baselineBundle) throw new Error(mutation.id + ': baseline rebuild changed the bundle unexpectedly');
      row.baselinePassed = true;

      await writeFile(target, edited);
      if (digest(await readFile(target)) !== row.sourceMutated || row.sourceBefore === row.sourceMutated) {
        throw new Error(mutation.id + ': edited source hash was not observed');
      }
      const mutantBundle = await build(mutation.id + '-mutated');
      row.buildSucceeded = true;
      row.bundleMutated = mutantBundle;
      if (mutantBundle === baselineBundle) throw new Error(mutation.id + ': source edit did not change production output');

      const mutant = await owningTest(mutation, 'mutated');
      if (await bundleHash() !== mutantBundle) throw new Error(mutation.id + ': the tested rebuild differs from the mutated bundle');
      row.failure = mutant.messages.slice(0, 12_000);
      if (mutant.status === 0 || mutant.stats.unexpected !== 1 || mutant.stats.expected !== 0 ||
          mutant.test.results.length !== 1 || mutant.test.results[0].status !== 'failed' ||
          !mutation.finding.test(mutant.messages)) {
        throw new Error(mutation.id + ': owning assertion did not identify the intended source defect');
      }
      row.killed = true;
      row.classification = 'killed-by-owning-assertion';
    } finally {
      await writeFile(target, original);
      row.sourceRestored = digest(await readFile(target)) === row.sourceBefore;
      if (!row.sourceRestored) throw new Error(mutation.id + ': source restoration failed');
      const restored = await build(mutation.id + '-restored');
      row.bundleRestoredHash = restored;
      row.bundleRestored = baselineBundle !== undefined && restored === baselineBundle;
      if (!row.bundleRestored) throw new Error(mutation.id + ': restored production output does not match its baseline');
      await writeFile(resolve(output, 'observations.json'), JSON.stringify(observations, null, 2) + '\n');
    }
    console.log(JSON.stringify({
      mutation: row.id, baselinePassed: row.baselinePassed, buildSucceeded: row.buildSucceeded,
      killed: row.killed, sourceRestored: row.sourceRestored, bundleRestored: row.bundleRestored,
    }));
  }
} catch (error) {
  failure = error;
} finally {
  await writeFile(resolve(output, 'observations.json'), JSON.stringify(observations, null, 2) + '\n');
}
if (failure) throw failure;
if (observations.length !== mutations.length || observations.some(row => !row.killed || !row.bundleRestored || !row.sourceRestored)) {
  throw new Error('The complete source-mutation gate did not succeed');
}
console.log('All ' + mutations.length + ' browser source mutations were killed; source and production dist are restored.');
