import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { resolve, relative, join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

/**
 * Required intercept-resend mechanism mutations. A kill requires a passing
 * named baseline, a successful changed production build, and a failed named
 * Vitest assertion. Source and the complete dist tree are restored each time.
 */
const root = process.cwd();
const output = resolve(root, 'test-results/challenge-mutations');
await mkdir(output, { recursive: true });
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const challengeFile = 'src/challenge/eve-recovery.ts';
const mutations = [
  {
    id: 'challenge-alphabet-accepts-two',
    file: challengeFile,
    edits: [[
      'answer.every(guess => guess === 0 || guess === 1);',
      'answer.every(guess => guess === 0 || guess === 1 || guess === 2);',
    ]],
    title: 'nonbinary guesses cannot win even with 999 correct',
  },
  {
    id: 'challenge-completeness-forced-true',
    file: challengeFile,
    edits: [[
      'const complete = observations.length === CHALLENGE_PHOTONS;',
      'const complete = true;',
    ]],
    title: 'incomplete measurement/resend history cannot win even with all guesses correct',
  },
  {
    id: 'challenge-threshold-removed',
    file: challengeFile,
    edits: [[
      'const won = inAlphabet && complete && correct >= CHALLENGE_WIN_CORRECT;',
      'const won = inAlphabet && complete;',
    ]],
    title: '799 correct guesses lose and exactly 800 correct guesses win',
  },
  {
    id: 'challenge-qber-wrongly-decides-win',
    file: challengeFile,
    edits: [[
      'const won = inAlphabet && complete && correct >= CHALLENGE_WIN_CORRECT;',
      'const won = inAlphabet && complete && correct >= CHALLENGE_WIN_CORRECT && causedQber === 0;',
    ]],
    title: 'QBER is reported but never decides the win, even at 100 percent disturbance',
  },
  {
    id: 'challenge-short-result-accepted',
    file: challengeFile,
    edits: [[
      "readBytes(raw, 'recover(oracle) result', { exact: CHALLENGE_PHOTONS })",
      "readBytes(raw, 'recover(oracle) result', { max: CHALLENGE_PHOTONS })",
    ]],
    title: 'strictly parses exactly 1,000 bytes and leaves nonbinary values for the losing judge',
  },
  {
    id: 'challenge-resend-ignores-eve-result-state',
    file: challengeFile,
    edits: [[
      'const bobBit = measurePolarization(angle, instance.bobAngles[start + offset], rng) as Bit;',
      'const bobBit = measurePolarization(instance.aliceAngles[start + offset], instance.bobAngles[start + offset], rng) as Bit;',
    ]],
    title: 'the resent state follows Eve’s actual result even when it differs from Alice’s bit',
  },
];

const digest = content => createHash('sha256').update(content).digest('hex');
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
  if (!paths.some(path => relative(directory, path) === 'index.html') ||
      !paths.some(path => path.endsWith('.js')) || !paths.some(path => path.endsWith('.css'))) {
    throw new Error('The production HTML, JavaScript and CSS must all exist');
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
async function command(executable, args, logName, timeout = 180_000) {
  const result = spawnSync(executable, args, {
    cwd: root, env: { ...process.env, CI: 'true' }, encoding: 'utf8', timeout,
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
  if (await command(npm, ['run', 'build'], label + '-build') !== 0) {
    throw new Error(label + ': build failed; this is not a mutation kill');
  }
  return bundleHash();
}
async function owningTest(mutation, phase) {
  const reportPath = resolve(output, mutation.id + '-' + phase + '.json');
  const status = await command(process.execPath, [
    resolve(root, 'node_modules/vitest/vitest.mjs'), 'run', 'src/challenge/eve-recovery.test.ts',
    '--testNamePattern=' + mutation.title, '--reporter=json', '--outputFile=' + reportPath,
  ], mutation.id + '-' + phase + '-test');
  const report = JSON.parse(await readFile(reportPath, 'utf8'));
  const tests = (report.testResults ?? []).flatMap(suite => suite.assertionResults ?? []);
  const matching = tests.filter(test => test.title === mutation.title);
  if (matching.length !== 1 || tests.filter(test => !['pending', 'skipped', 'todo'].includes(test.status)).length !== 1) {
    throw new Error(mutation.id + ': the named owning test must be the only executed test');
  }
  const test = matching[0];
  if (test.status === 'pending' || test.status === 'skipped' || test.status === 'todo') {
    throw new Error(mutation.id + ': a skipped owning test is not a valid result');
  }
  return { status, test, messages: (test.failureMessages ?? []).join('\n') };
}

const observations = [];
let failure;
try {
  for (const mutation of mutations) {
    const target = resolve(root, mutation.file);
    const original = await readFile(target, 'utf8');
    let edited = original;
    for (const [before, after] of mutation.edits) {
      if (edited.split(before).length - 1 !== 1) {
        throw new Error(mutation.id + ': source anchor must occur exactly once: ' + before);
      }
      edited = edited.replace(before, after);
    }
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
      if (baseline.status !== 0 || baseline.test.status !== 'passed') {
        throw new Error(mutation.id + ': the named baseline did not pass');
      }
      row.baselinePassed = true;
      await writeFile(target, edited);
      if (digest(await readFile(target)) !== row.sourceMutated) {
        throw new Error(mutation.id + ': edited source hash was not observed');
      }
      const mutantBundle = await build(mutation.id + '-mutated');
      row.buildSucceeded = true;
      row.bundleMutated = mutantBundle;
      if (mutantBundle === baselineBundle) throw new Error(mutation.id + ': production output did not change');
      const mutant = await owningTest(mutation, 'mutated');
      row.failure = mutant.messages.slice(0, 12_000);
      if (mutant.status === 0 || mutant.test.status !== 'failed') {
        throw new Error(mutation.id + ': the named owning assertion survived the source defect');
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
      if (!row.bundleRestored) throw new Error(mutation.id + ': restored dist differs from its baseline');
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
if (observations.length !== mutations.length || observations.some(row =>
  !row.baselinePassed || !row.killed || !row.sourceRestored || !row.bundleRestored)) {
  throw new Error('The complete Challenge mutation gate did not succeed');
}
console.log('All ' + mutations.length + ' Challenge mutations were killed; source and production dist are restored.');
