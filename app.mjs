import * as Engine from './engine.mjs';

const $ = (id) => document.getElementById(id);
const set = (id, value) => { if ($(id)) $(id).textContent = String(value); };
const listen = (id, type, handler) => { if ($(id)) $(id).addEventListener(type, handler); };
const number = (id, fallback) => $(id) ? Number($(id).value) : fallback;
const pct = (value, digits = 1) => Number.isFinite(value) ? (100 * value).toFixed(digits) + '%' : 'Insufficient statistics';
const count = (value) => Number(value).toLocaleString('en-US');
const NS = 'http://www.w3.org/2000/svg';
const state = {
  run: null, config: null, seed: '', revealed: 0, selected: -1,
  timer: null, page: 0, stage: 'prepare', correction: null, extraction: null,
  otp: null, bobKey: [], delivered: false, repeat: [], comparing: { a: null, b: null },
  generation: 0, repeating: false, manual: null, manualStage: 0, manualCounter: 0
};
const stages = ['prepare', 'measure', 'sift', 'compare', 'correct', 'use'];
const manualStages = [
  ['Choose a bit', 'Alice chooses the classical bit she wants this photon to represent.'],
  ['Prepare a state', 'Alice chooses Z or X and prepares the corresponding polarization.'],
  ['Choose a measurement', 'Bob independently chooses Z or X. He does not know Alice’s basis yet.'],
  ['Measure', 'A compatible basis gives a certain ideal result; incompatible bases give two equally likely results.'],
  ['Compare bases', 'Alice and Bob announce bases. They retain compatible events and discard incompatible events.']
];

function hashSeed(text) {
  let hash = 2166136261;
  for (const character of String(text)) { hash ^= character.codePointAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}
function rngFor(suffix) { return Engine.seededRng(hashSeed(state.seed + ':' + suffix)); }
function readConfig() {
  return {
    protocol: 'bb84', pulses: number('pulse-count', 1024),
    loss: number('loss-rate', 10) / 100, noise: number('noise-rate', 1) / 100,
    sampleFraction: number('sample-fraction', 20) / 100
  };
}
function complete() { return state.run !== null && state.revealed === state.run.events.length; }
function pause() {
  if (state.timer !== null) clearInterval(state.timer);
  state.timer = null;
  set('play-toggle', 'Play batch');
  if ($('play-toggle')) $('play-toggle').setAttribute('aria-pressed', 'false');
}
function emptyOutputs() {
  set('reconcile-status', 'Complete a batch to inspect the retained strings.');
  set('distill-status', 'Reconcile first. The extraction allowance is explicitly assumed.');
  set('message-status', 'Generate teaching key bits before sending a message.');
  set('ciphertext-output', 'No ciphertext yet');
  set('recovered-output', 'No delivered message yet');
  set('teaching-key-preview', 'No teaching key yet');
  set('correction-count', '0');
  set('disclosure-count', '0');
  if ($('correction-trace')) $('correction-trace').replaceChildren();
}
function resetRun() {
  pause();
  state.generation++;
  state.run = null; state.config = null; state.revealed = 0; state.selected = -1;
  state.correction = null; state.extraction = null; state.otp = null; state.bobKey = [];
  state.delivered = false; state.repeat = []; state.page = 0; state.repeating = false;
  state.stage = 'prepare';
  state.manual = null; state.manualStage = 0;
  set('photon-stage', 'Prepare a photon to begin the five-step walkthrough.');
  set('physics-state', 'No photon prepared yet.');
  set('physics-probabilities', 'Choose the preparation and measurement bases.');
  set('physics-result', 'No measurement yet.');
  if ($('photon-back')) $('photon-back').disabled = true;
  if ($('photon-next')) $('photon-next').disabled = true;
  emptyOutputs();
  set('run-status', 'Ready for your experiment. Choose settings, then run a batch.');
  set('repeat-status', 'Repeat a batch to see the sampling variation.');
  renderAll();
}
function beginRun() {
  resetRun();
  state.seed = $('experiment-seed') ? $('experiment-seed').value : 'quantum-link-1';
  if (!state.seed.trim()) {
    state.seed = 'quantum-link-1';
    if ($('experiment-seed')) $('experiment-seed').value = state.seed;
  }
  state.config = readConfig();
  try {
    state.run = Engine.simulate(state.config, rngFor('batch'));
    state.revealed = 1; state.selected = 0;
    set('run-status', 'Batch prepared. Step through photons, play, or complete the batch.');
    renderAll();
  } catch (error) { reportError(error); }
}
function reveal(amount) {
  if (!state.run) return;
  state.revealed = Math.min(state.run.events.length, amount);
  state.selected = Math.max(0, state.revealed - 1);
  state.page = Math.floor((state.revealed - 1) / 24);
  if (complete()) {
    pause(); state.stage = 'compare';
    set('run-status', 'Batch complete. Inspect the disclosed sample, then reconcile.');
  }
  renderAll();
}
function play() {
  if (!state.run) beginRun();
  if (!state.run || complete()) return;
  if (state.timer !== null) { pause(); return; }
  set('play-toggle', 'Pause batch');
  $('play-toggle').setAttribute('aria-pressed', 'true');
  const chunk = Math.max(1, Math.ceil(state.run.events.length / 90));
  state.timer = setInterval(() => reveal(state.revealed + chunk), 85);
}
function svgElement(tag, attributes, textContent) {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes || {})) element.setAttribute(key, String(value));
  if (textContent !== undefined) element.textContent = String(textContent);
  return element;
}
function drawBench(event, manual = false) {
  const group = $('bench-dynamic');
  if (!group) return;
  group.replaceChildren();
  const add = (tag, attributes, value) => group.appendChild(svgElement(tag, attributes, value));
  add('path', { d: 'M212 134 H748', class: 'bench-channel', stroke: '#35d6bb', 'stroke-width': 2, fill: 'none' });
  add('path', { d: 'M134 210 V265 H826 V210', class: 'bench-classical', stroke: '#7192a4', 'stroke-width': 1.5, 'stroke-dasharray': '6 7', fill: 'none' });
  [[44, 'ALICE', 'Preparation'], [744, 'BOB', 'Measurement']].forEach(([x, title, sub]) => {
    add('rect', { x, y: 63, width: 172, height: 146, rx: 20, fill: '#102530', stroke: '#355365' });
    add('text', { x: Number(x) + 86, y: 97, 'text-anchor': 'middle', fill: '#eefaf7', 'font-size': 20, 'font-weight': 700 }, title);
    add('text', { x: Number(x) + 86, y: 126, 'text-anchor': 'middle', fill: '#a8bdc8', 'font-size': 15 }, sub);
  });
  add('text', { x: 480, y: 42, 'text-anchor': 'middle', fill: '#a8bdc8', 'font-size': 16 }, manual ? 'Single-photon sandbox · ideal channel' : 'Illustrative optical bench · exact selected event');
  add('text', { x: 480, y: 289, 'text-anchor': 'middle', fill: '#a8bdc8', 'font-size': 15 }, 'Public discussion · authentication assumed');
  if (!event) {
    add('text', { x: 480, y: 126, 'text-anchor': 'middle', fill: '#d6e8e9', 'font-size': 20 }, 'Your experiment starts here');
    add('text', { x: 480, y: 166, 'text-anchor': 'middle', fill: '#a8bdc8', 'font-size': 16 }, 'Prepare one photon or run a batch');
    return;
  }
  const aBasis = event.aliceBasis === 0 || event.aliceBasis === 'Z' ? 'Z' : 'X';
  const bBasis = event.bobBasis === 0 || event.bobBasis === 'Z' ? 'Z' : 'X';
  const angle = Number.isFinite(event.aliceAngle) ? event.aliceAngle : (aBasis === 'Z' ? 0 : 45) + 90 * event.aliceBit;
  const hideBob = manual && state.manualStage < 3;
  add('text', { x: 130, y: 164, 'text-anchor': 'middle', fill: '#6fe8cd', 'font-size': 20 }, 'Bit ' + event.aliceBit + (manual && state.manualStage < 1 ? '' : ' · ' + aBasis));
  add('text', { x: 830, y: 164, 'text-anchor': 'middle', fill: '#85d8fa', 'font-size': 20 }, hideBob ? (state.manualStage < 2 ? 'Basis not chosen' : bBasis + ' basis') : (event.detected ? 'Bit ' + event.bobBit + ' · ' + bBasis : 'No detection'));
  add('circle', { cx: 480, cy: 134, r: 31, fill: '#102f36', stroke: event.detected ? '#6fe8cd' : '#b48d6b', 'stroke-width': 2, 'stroke-dasharray': event.detected ? '' : '4 4' });
  const dx = Math.cos(angle * Math.PI / 180) * 23;
  const dy = Math.sin(angle * Math.PI / 180) * 23;
  add('line', { x1: 480 - dx, y1: 134 + dy, x2: 480 + dx, y2: 134 - dy, stroke: manual && state.manualStage < 1 ? 'transparent' : '#b6fff0', 'stroke-width': 3 });
  add('text', { x: 480, y: 202, 'text-anchor': 'middle', fill: '#e2f4f2', 'font-size': 16 }, manual && state.manualStage < 1 ? 'State not prepared yet' : event.detected ? 'Prepared polarization ' + angle + '°' : 'Lost before a usable detection');
  add('text', { x: 480, y: 230, 'text-anchor': 'middle', fill: '#a8bdc8', 'font-size': 14 }, manual ? 'Sandbox measurements do not add key bits.' : 'Pulse ' + (Number(event.id) + 1) + ' · ' + roleLabel(event));
}
function roleLabel(event) {
  if (!event.detected) return 'Lost';
  if (event.testKind === 'sampled-key') return 'Disclosed sample';
  if (event.role === 'test') return 'Disclosed sample';
  if (event.keep || event.role === 'key') return 'Retained';
  return 'Incompatible bases';
}
function inspect(event) {
  if (!event) {
    set('event-position', 'No photon selected');
    set('event-summary', 'The selected photon and its table row will stay in sync.');
    ['event-alice', 'event-bob', 'event-outcome'].forEach(id => set(id, '—'));
    return;
  }
  set('event-position', 'Pulse ' + (Number(event.id) + 1));
  set('event-summary', 'Private simulated records are visible here for learning.');
  set('event-alice', 'Bit ' + event.aliceBit + ' · ' + event.aliceBasis + ' basis');
  set('event-bob', event.detected ? 'Bit ' + event.bobBit + ' · ' + event.bobBasis + ' basis' : 'No detection');
  set('event-outcome', roleLabel(event));
}
function renderCounts() {
  const events = state.run ? state.run.events.slice(0, state.revealed) : [];
  const detected = events.filter(event => event.detected).length;
  const compatible = events.filter(event => event.detected && event.aliceBasis === event.bobBasis).length;
  set('count-transmitted', count(state.revealed));
  set('count-detected', count(detected));
  set('count-sifted', count(compatible));
  set('count-sampled', complete() ? count(state.run.sampledIndices.length) : '0');
  set('count-mismatches', complete() ? count(state.run.sampleErrors) : '—');
  const q = complete() ? state.run.qber : null;
  const interval = complete() ? Engine.wilsonInterval(state.run.sampleErrors, state.run.sampledIndices.length) : null;
  set('qber-observed', pct(q));
  set('qber-expected', pct(state.config ? state.config.noise : readConfig().noise));
  set('qber-interval', interval && interval.n ? pct(interval.lower) + '–' + pct(interval.upper) : 'Insufficient statistics');
}
function renderStage() {
  const n = state.run ? state.run.counts : {};
  const text = {
    prepare: ['Prepare', 'A bit becomes a quantum state', 'Alice independently chooses a bit and one of two bases. The four prepared states form two incompatible measurement choices.', 'Use the single-photon controls to choose the bit and bases yourself.'],
    measure: ['Measure', 'A measurement has a probability', 'In this ideal BB84 model, compatible bases reproduce the prepared bit. Incompatible bases give either bit with equal probability before the selected readout-noise model.', 'Loss is modeled separately: a lost photon contributes no measured bit.'],
    sift: ['Sift', 'Keep compatible events', 'Alice and Bob publicly announce their bases and retain detections where those bases agree. The retained bit values stay private.', complete() ? count(n.sifted) + ' compatible detections before sampling.' : 'Complete the batch to see the sifting totals.'],
    compare: ['Compare', 'Spend a sample to learn about errors', 'A uniformly selected subset is disclosed and removed from the candidate key. The observed mismatch fraction describes that sample; it does not identify a cause or certify secrecy.', complete() ? count(state.run.sampledIndices.length) + ' positions disclosed; ' + count(state.run.alice.length) + ' positions remain.' : 'A batch must finish before the disclosed sample is available.'],
    correct: ['Correct', 'Agreement requires public work', 'The Cascade teaching variant compares block parities, locates discrepancies with parity queries, and revisits earlier blocks. Its public information is counted in the extraction allowance.', state.correction ? count(state.correction.correctionCount) + ' corrected discrepancies; ' + count(state.correction.leakBits) + ' public parity bits.' : 'Run reconciliation after inspecting the sample.'],
    use: ['Use', 'Key bits have a balance', 'A separate seeded Toeplitz exercise compresses the reconciled strings within an assumed entropy allowance. One-time-pad encryption then consumes a fresh segment; Bob decrypts with his independently calculated segment.', 'Replay seeds make all simulated values reproducible. These teaching bits are not secret.']
  }[state.stage];
  set('stage-kicker', text[0]); set('stage-title', text[1]); set('stage-description', text[2]);
  if ($('stage-facts')) { const item = document.createElement('li'); item.textContent = text[3]; $('stage-facts').replaceChildren(item); }
  document.querySelectorAll('#pipeline [data-step]').forEach(button => {
    const active = button.dataset.step === state.stage;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}
function renderTranscript() {
  const list = $('transcript-list');
  if (!list) return;
  const lines = [
    'Assumption: the classical channel is authenticated. This local simulation does not establish identities.',
    'The replay seed is public. All random choices and resulting teaching keys are reproducible.'
  ];
  if (complete()) {
    lines.push('Detection positions and measurement bases are public. Unsampled retained values are private protocol records, shown only in the instructor ledger.');
    lines.push('Sample: ' + state.run.sampledIndices.length + ' positions and their bit comparisons are disclosed and removed.');
  }
  if (state.correction) lines.push('Reconciliation: ' + state.correction.leakBits + ' parity bits disclosed across the recorded queries.');
  if (state.extraction) {
    lines.push('Confirmation: 32 tag bits and an independent public random seed.');
    lines.push('Extraction: a separate public Toeplitz seed; output length is constrained by the assumed allowance.');
  }
  if (state.delivered) lines.push('Delivery: ciphertext is public. The one-time pad by itself does not authenticate a message.');
  list.replaceChildren(...lines.map(line => {
    const item = document.createElement('li'); item.textContent = line; return item;
  }));
}
function filteredEvents() {
  if (!state.run) return [];
  const filter = $('ledger-filter') ? $('ledger-filter').value : 'all';
  return state.run.events.slice(0, state.revealed).filter(event => {
    if (filter === 'kept') return event.keep || event.role === 'key';
    if (filter === 'sampled') return event.role === 'test';
    if (filter === 'lost') return !event.detected;
    if (filter === 'discard') return event.role === 'discard';
    return true;
  });
}
function renderLedger() {
  const body = $('ledger-body');
  if (!body) return;
  const events = filteredEvents();
  const pages = Math.max(1, Math.ceil(events.length / 24));
  state.page = Math.min(Math.max(0, state.page), pages - 1);
  const rows = events.slice(state.page * 24, (state.page + 1) * 24);
  body.replaceChildren(...rows.map(event => {
    const tr = document.createElement('tr');
    const index = state.run.events.indexOf(event);
    tr.classList.toggle('selected', index === state.selected);
    const values = [String(index + 1), event.aliceBit, event.aliceBasis, event.bobBasis, event.detected ? event.bobBit : '—', roleLabel(event)];
    values.forEach((value, i) => {
      const td = document.createElement('td');
      if (i === 0) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'ledger-inspect'; button.textContent = String(value);
        button.setAttribute('aria-label', 'Inspect pulse ' + value);
        button.addEventListener('click', () => { pause(); state.selected = index; drawBench(event); inspect(event); renderLedger(); });
        td.append(button);
      } else td.textContent = String(value);
      tr.append(td);
    });
    return tr;
  }));
  if (!rows.length) {
    const tr = document.createElement('tr'); const td = document.createElement('td');
    td.colSpan = 6; td.textContent = 'No matching photons yet.'; tr.append(td); body.append(tr);
  }
  set('ledger-page', 'Page ' + (state.page + 1) + ' of ' + pages);
  if ($('ledger-prev')) $('ledger-prev').disabled = state.page === 0;
  if ($('ledger-next')) $('ledger-next').disabled = state.page >= pages - 1;
}
function renderBudget() {
  const n = state.run ? state.run.alice.length : 0;
  const assumption = Math.floor(n * number('entropy-assumption', 100) / 100);
  const predicted = state.correction ? Math.max(0, assumption - state.correction.leakBits - 32 - 32) : 0;
  set('entropy-assumption-value', number('entropy-assumption', 100) + '%');
  set('reconciled-count', state.correction ? count(n) : '0');
  set('agreement-cost', '32');
  set('margin-cost', '32');
  set('teaching-key-bits', state.extraction ? count(state.extraction.outputLength) : '0');
  set('key-balance', state.otp ? count(state.otp.keyBits.length - state.otp.cursor) : '0');
  if ($('entropy-assumption')) $('entropy-assumption').disabled = !!state.otp;
  if ($('distill-button')) $('distill-button').disabled = !state.correction || !!state.otp;
  if (state.correction && !state.extraction) set('distill-status', 'Assumed input allowance: ' + assumption + ' bits. After disclosure and margins, at most ' + predicted + ' teaching bits can be emitted.');
}
function renderMessage() {
  const bytes = new TextEncoder().encode($('message-input') ? $('message-input').value : '');
  set('message-bytes', count(bytes.length));
  set('message-bits', count(bytes.length * 8));
  if ($('send-message')) $('send-message').disabled = !state.otp || bytes.length === 0;
}
function renderMissions() {
  const done = {
    measure: !!state.manual && state.manualStage >= 3 || state.revealed > 0,
    sift: complete(),
    reconcile: !!state.correction && state.correction.residualErrors === 0,
    deliver: state.delivered
  };
  document.querySelectorAll('#mission-list [data-mission]').forEach(item => {
    const yes = !!done[item.dataset.mission];
    item.classList.toggle('complete', yes);
    const status = item.querySelector('.mission-state');
    if (status) { status.textContent = yes ? 'Complete' : 'To explore'; status.setAttribute('aria-label', yes ? 'Completed' : 'Not completed'); }
  });
}
function renderAll() {
  renderCounts(); renderStage(); renderTranscript(); renderLedger(); renderBudget(); renderMessage(); renderMissions();
  const event = state.run && state.selected >= 0 ? state.run.events[state.selected] : null;
  drawBench(event); inspect(event); drawExperiments();
  if ($('play-toggle')) $('play-toggle').disabled = complete();
  if ($('next-photon')) $('next-photon').disabled = !state.run || complete();
  if ($('finish-run')) $('finish-run').disabled = !state.run || complete();
  if ($('reconcile-button')) $('reconcile-button').disabled = !complete() || !state.run.alice.length || !state.run.sampledIndices.length || !!state.correction;
  if ($('repeat-runs')) $('repeat-runs').disabled = !complete() || state.repeating;
  ['save-run-a', 'save-run-b', 'download-report'].forEach(id => { if ($(id)) $(id).disabled = !complete(); });
}
function reconcile() {
  if (!complete() || state.correction || !state.run.alice.length || !state.run.sampledIndices.length) return;
  try {
    state.correction = Engine.cascade(state.run.alice, state.run.bob, { passes: 4 }, rngFor('cascade'));
    const corrected = state.correction;
    set('correction-count', count(corrected.correctionCount));
    set('disclosure-count', count(corrected.leakBits));
    set('reconcile-status', corrected.residualErrors === 0
      ? 'The simulator records agree after ' + corrected.correctionCount + ' corrections. Continue to the independent confirmation tag.'
      : corrected.residualErrors + ' discrepancies remain in this teaching run. The confirmation step may refuse an output.');
    const trace = $('correction-trace');
    if (trace) trace.replaceChildren(...corrected.trace.slice(0, 60).map(entry => {
      const li = document.createElement('li');
      li.textContent = typeof entry === 'string' ? entry : entry.kind === 'correction'
        ? 'Pass ' + entry.pass + ': corrected retained position ' + (entry.index + 1) + '.'
        : 'Pass ' + entry.pass + ', ' + (entry.kind === 'search-parity' ? 'binary search' : 'block check') +
          ': ' + entry.indices.length + ' positions, Alice parity ' + entry.aliceParity +
          ', Bob parity ' + entry.bobParity + ' · ' + entry.disclosedBits + ' bits disclosed.';
      return li;
    }));
    state.stage = 'correct'; renderAll();
  } catch (error) { reportError(error); }
}
function distill() {
  if (!state.correction || state.otp) return;
  try {
    const assumedEntropy = Math.floor(state.run.alice.length * number('entropy-assumption', 100) / 100);
    const result = Engine.extractTeachingKey({
      alice: state.run.alice, bob: state.correction.correctedBob,
      leakBits: state.correction.leakBits, assumedEntropy, marginBits: 32
    }, rngFor('extract'));
    state.extraction = result;
    set('distill-status', result.message);
    if (result.status === 'ready' && result.agreement && result.outputLength > 0) {
      state.otp = Engine.createOtpState(result.keyBits);
      state.bobKey = result.bobKeyBits.slice();
      set('teaching-key-preview', result.keyBits.slice(0, 48).join('') + (result.outputLength > 48 ? '…' : ''));
      set('distill-status', result.outputLength + ' reproducible teaching bits are ready. This is an assumed-budget exercise, not a secrecy certificate.');
      set('message-status', 'A fresh segment will be consumed for each delivery.');
      state.stage = 'use';
    } else {
      set('teaching-key-preview', 'No output key');
      set('message-status', 'No usable teaching key. Try a larger batch or change the stated teaching allowance.');
    }
    renderAll();
  } catch (error) { reportError(error); }
}
function sendMessage() {
  if (!state.otp) return;
  const bytes = new TextEncoder().encode($('message-input').value);
  if (!bytes.length) return;
  const needed = bytes.length * 8;
  const remaining = state.otp.keyBits.length - state.otp.cursor;
  if (needed > remaining) {
    set('message-status', 'Not enough key: this message needs ' + needed + ' unused bits; ' + remaining + ' remain. No bits were consumed.');
    return;
  }
  try {
    const result = Engine.encryptOtp(state.otp, bytes);
    const bobSegment = state.bobKey.slice(result.startOffset, result.startOffset + result.bitLength);
    const recovered = Engine.decryptOtp(result.cipherBytes, bobSegment);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(recovered);
    set('ciphertext-output', Array.from(result.cipherBytes, byte => byte.toString(16).padStart(2, '0')).join(' '));
    set('recovered-output', text);
    set('message-status', 'Delivered using ' + needed + ' fresh pad bits. Bob decoded the ciphertext with his own extracted segment. ' + result.remainingBits + ' bits remain.');
    state.delivered = true;
    renderBudget(); renderMissions(); renderTranscript();
  } catch (error) {
    set('message-status', 'Delivery could not be decoded. ' + error.message);
    renderBudget();
  }
}
function makeManual() {
  pause();
  const a = number('manual-alice-bit', 0);
  const aBasis = number('manual-alice-basis', 0);
  const bBasis = number('manual-bob-basis', 0);
  const seed = $('experiment-seed') ? $('experiment-seed').value : 'quantum-link-1';
  const rng = Engine.seededRng(hashSeed(seed + ':single:' + state.manualCounter++));
  state.manual = Engine.measurePhoton({ aliceBit: a, aliceBasis: aBasis, bobBasis: bBasis, noise: 0, loss: 0 }, rng);
  state.manualStage = 0;
  renderManual();
}
function renderManual() {
  if (!state.manual) return;
  const step = manualStages[state.manualStage];
  set('photon-stage', (state.manualStage + 1) + ' / ' + manualStages.length + ' · ' + step[0]);
  const event = state.manual;
  const same = event.aliceBasis === event.bobBasis;
  const pOne = same ? event.aliceBit : 0.5;
  const basis = event.aliceBasis === 0 || event.aliceBasis === 'Z' ? 'Z' : 'X';
  const ket = basis === 'Z' ? (event.aliceBit ? '|1⟩' : '|0⟩') : (event.aliceBit ? '|−⟩' : '|+⟩');
  set('physics-state', state.manualStage >= 1 ? 'Prepared state: ' + ket + '. ' + step[1] : step[1]);
  set('physics-probabilities', state.manualStage >= 2 ? 'P(0) = ' + pct(1 - pOne, 0) + ' · P(1) = ' + pct(pOne, 0) : 'Choose Bob’s basis to expose the measurement probabilities.');
  const bobIsZ = event.bobBasis === 0 || event.bobBasis === 'Z';
  const collapsed = bobIsZ ? (event.bobBit ? '|1⟩' : '|0⟩') : (event.bobBit ? '|−⟩' : '|+⟩');
  set('physics-result', state.manualStage >= 3 ? 'Observed bit: ' + event.bobBit + '. Post-measurement state: ' + collapsed + (same ? '. Compatible bases: retain before sampling.' : '. Incompatible bases: discard.') : 'Outcome is hidden until the measurement step.');
  if ($('photon-back')) $('photon-back').disabled = state.manualStage === 0;
  if ($('photon-next')) $('photon-next').disabled = state.manualStage === manualStages.length - 1;
  drawBench(event, true);
  renderMissions();
}
async function repeatRuns() {
  if (!complete() || state.repeating) return;
  state.repeating = true; state.repeat = [];
  const token = state.generation;
  const config = { ...state.config };
  const baseSeed = state.seed;
  renderAll();
  for (let index = 0; index < 20; index++) {
    if (token !== state.generation) return;
    const result = Engine.simulate(config, Engine.seededRng(hashSeed(baseSeed + ':repeat:' + index)));
    state.repeat.push({ index: index + 1, n: result.sampledIndices.length, errors: result.sampleErrors, qber: result.qber, interval: Engine.wilsonInterval(result.sampleErrors, result.sampledIndices.length) });
    set('repeat-status', 'Completed ' + (index + 1) + ' of 20 reproducible batches.');
    drawExperiments();
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  if (token !== state.generation) return;
  state.repeating = false;
  set('repeat-status', '20 reproducible batches. Each dot is an observed sample; the dashed line is the configured readout-error probability.');
  renderAll();
}
function drawExperiments() {
  const svg = $('experiment-chart');
  const body = $('experiment-body');
  if (!svg) return;
  svg.replaceChildren();
  svg.setAttribute('viewBox', '0 0 720 260');
  const add = (tag, attributes, value) => svg.appendChild(svgElement(tag, attributes, value));
  const results = state.repeat.length ? state.repeat : complete() ? [{ index: 1, n: state.run.sampledIndices.length, errors: state.run.sampleErrors, qber: state.run.qber, interval: Engine.wilsonInterval(state.run.sampleErrors, state.run.sampledIndices.length) }] : [];
  const max = Math.min(1, Math.max(0.1, ...results.filter(r => r.n > 0).map(r => r.interval.upper * 1.1)));
  const y = value => 208 - value / max * 172;
  const x = index => 75 + index / Math.max(19, results.length - 1) * 600;
  add('title', { id: 'experiment-chart-title' }, 'Observed sample error rates and approximate 95 percent Wilson intervals');
  add('desc', { id: 'experiment-chart-desc' }, 'Dots are observed QBER; vertical lines are approximate 95 percent Wilson intervals. The dashed amber line is configured readout noise. The table below provides the same measured values.');
  add('line', { x1: 65, y1: 25, x2: 65, y2: 208, stroke: '#7192a4' });
  add('line', { x1: 65, y1: 208, x2: 688, y2: 208, stroke: '#7192a4' });
  [0, 0.5, 1].forEach(fraction => {
    const value = max * fraction;
    add('text', { x: 56, y: y(value) + 5, 'text-anchor': 'end', fill: '#a8bdc8', 'font-size': 14 }, pct(value, 0));
    add('line', { x1: 65, y1: y(value), x2: 688, y2: y(value), stroke: '#27414e', 'stroke-dasharray': '3 6' });
  });
  const expected = state.config ? state.config.noise : readConfig().noise;
  add('line', { x1: 65, y1: y(expected), x2: 688, y2: y(expected), stroke: '#e7bd78', 'stroke-width': 2, 'stroke-dasharray': '8 5' });
  results.forEach((result, index) => {
    if (!result.n) return;
    add('line', { x1: x(index), y1: y(result.interval.lower), x2: x(index), y2: y(result.interval.upper), stroke: '#85d8fa', 'stroke-width': 2 });
    add('circle', { cx: x(index), cy: y(result.qber), r: 4.5, fill: '#6fe8cd' });
  });
  add('text', { x: 380, y: 245, 'text-anchor': 'middle', fill: '#a8bdc8', 'font-size': 15 }, results.length ? 'Batch number · 1 to ' + Math.max(20, results.length) : 'Run an experiment to reveal measured data');
  if (body) body.replaceChildren(...results.map(result => {
    const tr = document.createElement('tr');
    [result.index, result.n, result.errors, pct(result.qber), result.n ? pct(result.interval.lower) + '–' + pct(result.interval.upper) : 'Insufficient statistics'].forEach(value => {
      const td = document.createElement('td'); td.textContent = String(value); tr.append(td);
    });
    return tr;
  }));
}
function summary() {
  if (!complete()) return null;
  return {
    schema: 'quantum-link-report-v1',
    model: 'BB84 classical teaching simulation; independent readout errors and loss',
    seed: state.seed, settings: { ...state.config }, counts: { ...state.run.counts },
    sample: { compared: state.run.sampledIndices.length, mismatches: state.run.sampleErrors, observedQber: state.run.qber, expectedQber: state.config.noise, interval: Engine.wilsonInterval(state.run.sampleErrors, state.run.sampledIndices.length) },
    reconciliation: state.correction ? { corrections: state.correction.correctionCount, publicParityBits: state.correction.leakBits, residualErrorsInSimulator: state.correction.residualErrors } : null,
    extraction: state.extraction ? { status: state.extraction.status, assumedEntropy: state.extraction.assumedEntropy, agreementTagBits: 32, marginBits: 32, outputBits: state.extraction.outputLength } : null,
    usage: { consumedBits: state.otp ? state.otp.cursor : 0, remainingBits: state.otp ? state.otp.keyBits.length - state.otp.cursor : 0 },
    limitations: [
      'Public replay seeds reveal all simulated randomness; output is not secret.',
      'Authentication of public discussion is assumed, not implemented.',
      'The entropy allowance is assumed; no finite-key security guarantee is calculated.',
      'Wilson intervals use an approximate independent-error model and are not security bounds.',
      'OTP confidentiality does not provide message authentication.'
    ]
  };
}
function saveComparison(which) {
  const current = summary();
  if (!current) return;
  state.comparing[which] = current;
  const body = $('comparison-body');
  if (!body) return;
  const rows = [
    ['Seed', r => r.seed], ['Pulses', r => r.settings.pulses], ['Loss', r => pct(r.settings.loss)],
    ['Configured noise', r => pct(r.settings.noise)], ['Sample size', r => r.sample.compared],
    ['Observed QBER', r => pct(r.sample.observedQber)],
    ['Approx. 95% interval', r => r.sample.compared ? pct(r.sample.interval.lower) + '–' + pct(r.sample.interval.upper) : 'Insufficient statistics']
  ];
  body.replaceChildren(...rows.map(([label, value]) => {
    const tr = document.createElement('tr');
    [label, state.comparing.a ? value(state.comparing.a) : 'Not saved', state.comparing.b ? value(state.comparing.b) : 'Not saved'].forEach((text, index) => {
      const cell = document.createElement(index ? 'td' : 'th'); cell.textContent = String(text); tr.append(cell);
    });
    return tr;
  }));
}
function downloadReport() {
  const report = summary();
  if (!report) return;
  report.repeatedBatches = state.repeat;
  report.comparison = state.comparing;
  report.conclusion = $('report-conclusion') ? $('report-conclusion').value : '';
  const blob = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = 'quantum-link-experiment.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function updateControlLabels() {
  set('loss-rate-value', number('loss-rate', 10) + '%');
  set('noise-rate-value', number('noise-rate', 1) + '%');
  set('sample-fraction-value', number('sample-fraction', 20) + '%');
}
function reportError(error) {
  pause();
  set('run-status', 'The experiment could not complete: ' + error.message);
}
listen('new-run', 'click', beginRun);
listen('play-toggle', 'click', play);
listen('next-photon', 'click', () => { pause(); reveal(state.revealed + 1); });
listen('finish-run', 'click', () => { if (state.run) reveal(state.run.events.length); });
listen('reconcile-button', 'click', reconcile);
listen('distill-button', 'click', distill);
listen('send-message', 'click', sendMessage);
listen('message-input', 'input', renderMessage);
listen('entropy-assumption', 'input', () => { if (!state.otp) state.extraction = null; renderBudget(); });
listen('ledger-filter', 'change', () => { state.page = 0; renderLedger(); });
listen('ledger-prev', 'click', () => { state.page--; renderLedger(); });
listen('ledger-next', 'click', () => { state.page++; renderLedger(); });
listen('inspect-reset', 'click', () => { state.selected = state.revealed - 1; renderAll(); });
listen('manual-measure', 'click', makeManual);
listen('photon-back', 'click', () => { if (state.manualStage > 0) state.manualStage--; renderManual(); });
listen('photon-next', 'click', () => { if (!state.manual) makeManual(); else if (state.manualStage < manualStages.length - 1) state.manualStage++; renderManual(); });
['manual-alice-bit', 'manual-alice-basis', 'manual-bob-basis'].forEach(id => listen(id, 'change', makeManual));
listen('repeat-runs', 'click', repeatRuns);
listen('save-run-a', 'click', () => saveComparison('a'));
listen('save-run-b', 'click', () => saveComparison('b'));
listen('download-report', 'click', downloadReport);
['pulse-count', 'loss-rate', 'noise-rate', 'sample-fraction'].forEach(id => {
  listen(id, 'change', () => { updateControlLabels(); resetRun(); });
});
// Invalidate on typing, before a later click can blur the seed field and move
// the run controls between pointer-down and click.
listen('experiment-seed', 'input', resetRun);
document.querySelectorAll('#preset-controls [data-preset]').forEach(button => {
  button.addEventListener('click', () => {
    const presets = { clear: [0, 0], lossy: [70, 0], noisy: [10, 5] };
    const values = presets[button.dataset.preset];
    if (!values) return;
    $('loss-rate').value = values[0]; $('noise-rate').value = values[1];
    updateControlLabels(); resetRun();
  });
});
document.querySelectorAll('#pipeline [data-step]').forEach(button => {
  button.addEventListener('click', () => { state.stage = stages.includes(button.dataset.step) ? button.dataset.step : 'prepare'; renderStage(); });
});
updateControlLabels();
resetRun();
