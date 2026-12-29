import './chrome.css';
import './styles.css';
import * as Engine from './engine';
import { mountEveExhibit } from './eve-ui';
import { mountQuantumLinkChallenge } from './student-challenge';
import './challenge-theme.css';
import type { FiniteConfig, FiniteRun, FiniteReconciliation, FiniteExtraction, PhotonEvent, OtpState, Interval, FiniteBudget } from './types';

const tabs = ['photon','experiment','evidence','reconcile','key','eve','message','challenge'] as const;
type Tab = typeof tabs[number];
type Summary = { seed:string; settings:FiniteConfig; sent:number; detected:number; key:number; tests:number; errors:number; qber:number|null; status:string; budget:number };
type Repetition = { index:number; n:number; errors:number; qber:number|null; interval:Interval };
const el = <T extends HTMLElement = HTMLElement>(id:string):T => {
  const value = document.getElementById(id);
  if (!value) throw new Error('Missing interface element: '+id);
  return value as T;
};
const text = (id:string, value:unknown):void => { el(id).textContent = String(value); };
const input = (id:string):HTMLInputElement => el<HTMLInputElement>(id);
const select = (id:string):HTMLSelectElement => el<HTMLSelectElement>(id);
const button = (id:string):HTMLButtonElement => el<HTMLButtonElement>(id);
const numeric = (id:string):number => Number((el(id) as HTMLInputElement | HTMLSelectElement).value);
const fmt = (value:number):string => value.toLocaleString('en-US');
const pct = (value:number|null, digits=1):string => value === null || !Number.isFinite(value) ? 'Insufficient statistics' : (100*value).toFixed(digits)+'%';
const fixed = (value:number|null, digits=2):string => value === null ? '—' : value.toLocaleString('en-US',{maximumFractionDigits:digits,minimumFractionDigits:digits});
const pauseTick = ():Promise<void> => new Promise(resolve => setTimeout(resolve,0));
const state = {
  tab:'photon' as Tab, run:null as FiniteRun|null, config:null as FiniteConfig|null, seed:'',
  revealed:0, selected:-1, page:0, timer:null as ReturnType<typeof setInterval>|null,
  manual:null as PhotonEvent|null, manualStage:0, manualCounter:0, mode:'manual' as 'manual'|'batch',
  correction:null as FiniteReconciliation|null, extraction:null as FiniteExtraction|null,
  otp:null as OtpState|null, bobKey:[] as number[], delivered:false, busy:false,
  transit:null as {cipherBytes:Uint8Array;keyBits:number[];altered:boolean}|null,
  generation:0, repeating:false, repeat:[] as Repetition[],
  comparing:{a:null as Summary|null,b:null as Summary|null},
  learned:{measure:false,sift:false,scale:false}, scalingAttempted:false
};
const eveExhibit=mountEveExhibit();
mountQuantumLinkChallenge(el('challenge'));
const manualSteps = [
  ['Choose a bit','Alice chooses a classical bit.'],
  ['Prepare the state','Alice prepares the selected Z or X state.'],
  ['Choose a measurement','Bob chooses his basis independently.'],
  ['Measure','The recorded result is sampled from the measurement probabilities.'],
  ['Compare bases','Bases become public; incompatible measurements are discarded.']
];
function seedHash(value:string):number {
  let h=2166136261;
  for (const ch of value) { h ^= ch.codePointAt(0) ?? 0; h=Math.imul(h,16777619); }
  return h>>>0;
}
function rng(suffix:string) { return Engine.seededRng(seedHash(state.seed+':'+suffix)); }
function config():FiniteConfig {
  const epsilon=numeric('security-epsilon');
  return {n:numeric('key-target'),k:numeric('test-target'),pulses:numeric('pulse-count'),loss:numeric('loss-rate')/100,noise:numeric('noise-rate')/100,
    qTol:numeric('qber-tolerance')/100,epsSec:epsilon,epsCor:epsilon};
}
function planInputIssue():string|null {
  for (const [id,name] of [['key-target','key target n'],['test-target','test target k']]) {
    const field=input(id), value=Number(field.value);
    if (!field.value.trim() || !Number.isInteger(value) || value<1 || value>25000) {
      return 'Choose a positive whole-number '+name+' from 1 to 25,000 before running. No key is available for an empty, zero, or invalid target.';
    }
  }
  return null;
}
function snapshot():string { return JSON.stringify({seed:input('experiment-seed').value,...config()}); }
let lastInputs=snapshot();
function completed():boolean { return state.run !== null && state.revealed === state.run.events.length; }
const panelId=(tab:Tab):string=>tab==='challenge'?'challenge':'panel-'+tab;
const tabHash=(tab:Tab):string=>tab==='challenge'?'#challenge':'#panel-'+tab;
function tabFromHash():Tab {
  const raw=location.hash.slice(1);
  const name=(raw.startsWith('panel-')?raw.slice(6):raw) as Tab;
  if(raw==='student-adversary'||raw==='attack-challenge')return 'challenge';
  return tabs.includes(name) ? name : 'photon';
}
function showTab(tab:Tab, focus=false, historyMode:'replace'|'push'|'none'='replace'):void {
  state.tab=tab;
  const hash=tabHash(tab);
  if(tab==='challenge'&&(location.hash==='#student-adversary'||location.hash==='#attack-challenge')) {
    history.replaceState(null,'',hash);
  } else if(historyMode!=='none' && location.hash!==hash) {
    if(historyMode==='push') history.pushState(null,'',hash);
    else history.replaceState(null,'',hash);
  }
  const full=input('view-full').checked;
  for (const name of tabs) {
    const active=name===tab;
    el(panelId(name)).hidden=!full && !active;
    const target=el('tab-'+name);
    target.setAttribute('aria-selected',String(active));
    target.tabIndex=active ? 0 : -1;
  }
  text('guide-status','Stage '+(tabs.indexOf(tab)+1)+' of '+tabs.length+' · '+el('tab-'+tab).textContent?.replace(/^\s*\d+\s*/,''));
  if (focus) el('tab-'+tab).focus({preventScroll:full});
  // With every stage on the page, choosing one brings it into view.
  if (full && historyMode==='push') el(panelId(tab)).scrollIntoView({block:'start'});
}
function pause():void {
  if (state.timer !== null) clearInterval(state.timer);
  state.timer=null; text('play-toggle','Play batch'); button('play-toggle').setAttribute('aria-pressed','false');
}
function retire(reason:string):void {
  pause(); state.generation++;
  state.run=null; state.config=null; state.revealed=0; state.selected=-1; state.page=0;
  state.correction=null; state.extraction=null; state.otp=null; state.bobKey=[];
  state.delivered=false; state.busy=false; state.repeating=false; state.repeat=[];state.transit=null;
  state.manual=null; state.manualStage=0; state.mode='manual';
  text('run-status',reason);
  text('distill-status','Reconcile before confirming agreement and extracting the teaching key.');
  text('message-status','Distill enough unused teaching bits to deliver a message.');
  text('message-checks','No delivery checks have run yet.');text('delivery-verdict','');
  text('alteration-explanation','');el('alteration-explanation').hidden=true;
  text('ciphertext-output','No ciphertext yet'); text('recovered-output','No delivered message yet');
  text('teaching-key-preview','No teaching key distilled yet.');
  text('repeat-status','Complete a batch before repeating its settings.');
  renderAll();
}
function settingsChanged():void {
  const next=snapshot();
  if (next===lastInputs) return;
  lastInputs=next;
  eveExhibit.reset();
  retire(planInputIssue() ?? 'Settings changed. The previous run and teaching key were retired. Start a new batch.');
}
function renderPlan():void {
  const chosen=config(), issue=planInputIssue();
  text('loss-value',pct(chosen.loss ?? .1,0)); text('noise-value',pct(chosen.noise ?? .01,1));
  text('run-experiment','Run planned block');
  for(const id of ['key-target','test-target']) {
    const field=input(id), value=Number(field.value);
    field.setAttribute('aria-invalid',String(!field.value.trim() || !Number.isInteger(value) || value<1 || value>25000));
  }
  if(issue){text('plan-status',issue);return;}
  const plan=Engine.makePlan(chosen);
  text('plan-status','Before transmission: n = '+fmt(plan.keyTarget)+' Z key bits; k ≥ '+fmt(plan.testTarget)+
    ' X test bits; Q = '+pct(plan.qTol)+'. Maximum '+fmt(plan.leakCap)+' public parity bits. Stop when both quotas are reached, or at '+fmt(plan.signalCap)+' signals.');
}
async function beginRun():Promise<void> {
  if (state.busy || state.repeating) return;
  const issue=planInputIssue();
  if(issue){retire(issue);return;}
  retire('Preparing the fixed protocol plan…');
  state.seed=input('experiment-seed').value.trim() || 'quantum-link-1';
  input('experiment-seed').value=state.seed; lastInputs=snapshot();
  state.config=config(); state.busy=true; state.mode='batch';
  const token=state.generation; const chosen={...state.config};
  showTab('experiment'); renderButtons(); await pauseTick();
  try {
    const run=Engine.simulateFinite(chosen,rng('batch'));
    if (token!==state.generation) return;
    state.run=run; state.revealed=Math.min(1,run.events.length); state.selected=state.revealed ? 0 : -1;
    text('run-status','Batch acquired. Step through its recorded events, play, or complete the reveal. Actual acquisition: '+fmt(run.counts.pulses)+' of '+fmt(run.plan.signalCap)+' allowed signals.');
  } catch (error) { text('run-status',error instanceof Error ? error.message : String(error)); }
  finally { if (token===state.generation) { state.busy=false; renderAll(); } }
}
function reveal(amount:number):void {
  if (!state.run) return;
  state.revealed=Math.min(state.run.events.length,amount);
  state.selected=state.revealed-1; state.mode='batch'; state.page=Math.floor(Math.max(0,state.selected)/24);
  if (completed()) {
    pause();
    const r=state.run;
    text('run-status','Batch complete: '+fmt(r.counts.pulses)+' signals sent; '+fmt(r.counts.detected)+' detections. '+parameterMessage(r));
  }
  renderAll();
}
function play():void {
  if (!state.run || completed() || state.busy) return;
  if (state.timer !== null) { pause(); return; }
  text('play-toggle','Pause batch'); button('play-toggle').setAttribute('aria-pressed','true');
  const chunk=Math.max(1,Math.ceil(state.run.events.length/75));
  state.timer=setInterval(()=>reveal(state.revealed+chunk),90);
}
function parameterMessage(run:FiniteRun):string {
  if (run.status==='insufficient-statistics') return 'Insufficient statistics: '+fmt(run.alice.length)+' of '+fmt(run.plan.keyTarget)+
    ' required Z key bits, and '+fmt(run.sampledIndices.length)+' of at least '+fmt(run.plan.testTarget)+' required X test bits. No key can be released.';
  if (run.status==='excessive-errors') return 'Protocol aborted: observed X-test QBER '+pct(run.qber)+' exceeds the preselected '+pct(run.plan.qTol)+' tolerance.';
  if (!run.budget.outputLength) return 'Both quotas were reached and the test passed. Zero key, protocol stopped: the finite-sample and public-discussion costs exceed this block’s allowance. Plan a larger n and k; increasing only the browser cap does not change the bound.';
  return 'The separate basis quotas are met and observed X-test QBER '+pct(run.qber)+' passes the fixed '+pct(run.plan.qTol)+' tolerance. Reconciliation is available.';
}
function makeManual():void {
  pause(); state.mode='manual'; state.manualStage=0;
  const seed=input('experiment-seed').value;
  state.manual=Engine.measurePhoton({aliceBit:numeric('manual-alice-bit'),aliceBasis:numeric('manual-alice-basis'),
    bobBasis:numeric('manual-bob-basis'),loss:0,noise:0},Engine.seededRng(seedHash(seed+':single:'+state.manualCounter++)));
  renderBench(); renderButtons(); showTab('photon');
}
function roleLabel(event:PhotonEvent):string {
  if (!event.detected) return 'Lost before detection';
  if (event.role==='test') return 'X test bit · disclosed';
  if (event.role==='key') return 'Z key candidate';
  return event.discardReason==='surplus' ? 'Surplus Z match · discarded' : 'Incompatible bases · discarded';
}
function renderBench():void {
  const manual=state.mode==='manual';
  const event=manual ? state.manual : state.run?.events[state.selected] ?? null;
  button('return-batch').hidden=!state.run;
  button('photon-back').disabled=!manual || !event || state.manualStage===0;
  button('photon-next').disabled=!manual || !event || state.manualStage===4;
  if (!event) {
    text('bench-mode','Single-photon walkthrough'); text('bench-alice','No photon yet'); text('bench-bob','No measurement yet');
    text('bench-state','Choose a bit and two bases, then send one photon.');
    text('photon-stage','Send one photon to begin the five-step walkthrough.');
    text('event-position','No photon selected'); text('event-summary','This record describes the same photon as the bench.');
    for (const id of ['event-alice','event-bob','event-outcome']) text(id,'—');
    text('physics-state','No photon prepared yet.'); text('physics-probabilities','Choose the bases, then step to Bob’s measurement choice.'); text('physics-result','No measurement yet.');
    return;
  }
  const visible=!manual || state.manualStage>=3;
  const alice='Bit '+event.aliceBit+' · '+event.aliceBasis+' basis';
  const bob=visible ? event.detected ? 'Bit '+event.bobBit+' · '+event.bobBasis+' basis' : 'No detection' : 'Not measured · '+event.bobBasis+' basis';
  text('bench-alice',alice); text('event-alice',alice); text('bench-bob',bob); text('event-bob',bob);
  text('bench-mode',manual ? 'Manual example · ideal channel' : 'Batch pulse '+fmt(event.id+1));
  text('event-position',manual ? 'Manual example' : 'Batch pulse '+fmt(event.id+1));
  text('event-summary',manual ? 'This manual record and the bench show one example. The batch and its counts are unchanged.' : 'The bench and this record show the selected batch event.');
  const same=event.aliceBasis===event.bobBasis;
  const outcome=manual ? !visible ? 'Outcome not revealed' : same ? 'Compatible bases · '+(event.aliceBasis==='Z' ? 'key role' : 'test role') : 'Incompatible bases · discard' : roleLabel(event);
  text('event-outcome',outcome);
  const ket=event.aliceBasis==='Z' ? (event.aliceBit ? '|1⟩' : '|0⟩') : (event.aliceBit ? '|−⟩' : '|+⟩');
  text('bench-state',(manual && state.manualStage<1 ? 'Alice’s state is prepared in the next step.' : 'Prepared state '+ket+' · polarization '+event.aliceAngle+'°')+(manual ? ' · no batch bits added' : ''));
  const stage=manualSteps[state.manualStage];
  text('photon-stage',manual ? (state.manualStage+1)+' / 5 · '+stage[0]+'. '+stage[1] : 'Selected recorded event. Inspect another ledger row or return to the batch.');
  text('physics-state',manual && state.manualStage<1 ? 'Preparation is the next step.' : 'Prepared state: '+ket+'.');
  text('physics-probabilities',manual && state.manualStage<2 ? 'Step to Bob’s basis choice to reveal the probabilities.' :
    'Ideal measurement: P(0) = '+pct(event.probabilities.outcome0,0)+'; P(1) = '+pct(event.probabilities.outcome1,0)+'.');
  const collapsed=event.bobBasis==='Z' ? (event.bobBit ? '|1⟩' : '|0⟩') : (event.bobBit ? '|−⟩' : '|+⟩');
  text('physics-result',!visible ? 'Outcome hidden until the measurement step.' : event.detected ?
    'Observed bit: '+event.bobBit+'. '+(manual ? 'Post-measurement state: '+collapsed+'.' : 'Bob’s classical readout includes the configured noise model.') : 'No photon reached Bob, so there is no measurement outcome.');
}
function renderCounts():void {
  let detected=0,sifted=0;
  if (state.run) for (let i=0;i<state.revealed;i++) {
    const e=state.run.events[i]; if (e.detected) detected++; if (e.detected && e.matched) sifted++;
  }
  text('count-transmitted',fmt(state.revealed)); text('count-detected',fmt(detected)); text('count-sifted',fmt(sifted));
  text('count-sampled',completed() ? fmt(state.run!.sampledIndices.length) : '0');
  text('count-key',completed() ? fmt(state.run!.alice.length) : '0');
  text('count-mismatches',completed() ? fmt(state.run!.sampleErrors) : '—');
  const interval=completed() ? state.run!.interval : null;
  text('qber-observed',completed() ? pct(state.run!.qber) : '—');
  text('qber-interval',interval?.n ? pct(interval.lower)+'–'+pct(interval.upper) : 'Insufficient statistics');
  text('qber-expected',pct((state.config ?? config()).noise ?? .01));
  text('sample-decision',completed() ? parameterMessage(state.run!) : 'Complete a batch to inspect the test sample.');
}
function renderTranscript():void {
  const lines=['Classical-channel authentication is assumed; this local simulation establishes no identities.',
    'Replay seeds are public. Every simulated random choice is reproducible.'];
  if (completed()) {
    const r=state.run!;
    lines.push('Detection positions and measurement bases are public. Z key values are not published.',
      fmt(r.sampledIndices.length)+' X matches are disclosed for testing; the precommitted minimum was '+fmt(r.plan.testTarget)+'.',
      fmt(r.counts.surplus)+' surplus Z matches are discarded. The selected Z positions, not their bit values, are public.');
  }
  if (state.correction) lines.push('Reconciliation disclosed '+fmt(state.correction.leakBits)+' actual parity bits. '+
    (state.correction.status==='ready' ? fmt(state.correction.paddingBits)+' fixed padding bits complete the precommitted '+fmt(state.correction.leakCap)+'-bit payload.' : 'The disclosure cap stopped the procedure.'));
  if (state.extraction?.agreement !== null && state.extraction) lines.push('Confirmation publishes '+state.extraction.agreementLeak+' hash-tag bits and an independent public seed. Its cost is already included in the theorem’s security term.');
  if (state.extraction?.status==='ready') lines.push('Privacy amplification publishes a fresh Toeplitz seed and the chosen output length.');
  if (state.delivered) lines.push('The ciphertext is public. One-time-pad encryption alone does not authenticate it.');
  if (state.transit?.altered) lines.push('One public ciphertext bit was flipped in transit. Decryption still completes; this one-time pad has no alteration check.');
  el('transcript-list').replaceChildren(...lines.map(value=>{const li=document.createElement('li');li.textContent=value;return li;}));
}
function filteredEvents():PhotonEvent[] {
  if (!state.run) return [];
  const filter=select('ledger-filter').value;
  return state.run.events.slice(0,state.revealed).filter(e=>filter==='all' || (filter==='kept' && e.role==='key') ||
    (filter==='sampled' && e.role==='test') || (filter==='lost' && !e.detected) || (filter==='discard' && e.role==='discard'));
}
function emptyRow(body:HTMLElement,columns:number,message:string):void {
  const row=document.createElement('tr'); const cell=document.createElement('td');cell.colSpan=columns;cell.textContent=message;row.append(cell);body.replaceChildren(row);
}
function renderLedger():void {
  const events=filteredEvents(); const pages=Math.max(1,Math.ceil(events.length/24));
  state.page=Math.max(0,Math.min(state.page,pages-1)); const body=el('ledger-body');
  const rows=events.slice(state.page*24,state.page*24+24).map(event=>{
    const row=document.createElement('tr'); row.classList.toggle('selected',event.id===state.selected && state.mode==='batch');
    const values=[String(event.id+1),String(event.aliceBit),event.aliceBasis,event.bobBasis,event.detected ? String(event.bobBit) : '—',roleLabel(event)];
    values.forEach((value,index)=>{
      const cell=document.createElement('td');
      if (index===0) {
        const control=document.createElement('button'); control.type='button';control.textContent=value;
        control.setAttribute('aria-label',value+': inspect pulse');
        control.addEventListener('click',()=>{pause();state.selected=event.id;state.mode='batch';renderBench();renderLedger();showTab('photon',true,'push');});
        cell.append(control);
      } else cell.textContent=value;
      row.append(cell);
    }); return row;
  });
  if (rows.length) body.replaceChildren(...rows); else emptyRow(body,6,'No matching events yet.');
  text('ledger-page','Page '+(state.page+1)+' of '+pages);
  button('ledger-prev').disabled=state.page===0;button('ledger-next').disabled=state.page>=pages-1;
}
function renderReconciliation():void {
  const r=state.run,c=state.correction;
  text('correction-count',fmt(c?.correctionCount ?? 0)); text('disclosure-count',fmt(c?.leakBits ?? 0));
  text('disclosure-cap',r ? fmt(r.plan.leakCap) : '—');
  if (!completed()) text('reconcile-status','Complete a batch to inspect the retained strings.');
  else if (r!.status!=='passed') text('reconcile-status',parameterMessage(r!));
  else if (!c) text('reconcile-status','Batch complete. The key and test quotas passed; '+fmt(r!.alice.length)+' retained Z bits are ready for reconciliation.');
  else if (c.status==='leakage-cap-exceeded') text('reconcile-status','Protocol aborted: reconciliation reached its precommitted disclosure cap. No additional parity was disclosed and no key will be released.');
  else text('reconcile-status','Reconciliation recorded '+fmt(c.correctionCount)+' corrections. '+(c.residualErrors ?
    'The instructor record still has '+fmt(c.residualErrors)+' disagreements. ' : 'The instructor records now agree. ')+
    'Select Distill teaching key in Size the key to run the independent confirmation tag and extraction.');
  text('leakage-reference',c ? 'First block: '+fmt(c.firstBlockSize)+' bits. Shannon reference n·h(observed test QBER) = '+fixed(c.shannonLimit)+
    ' bits; actual public parity cost = '+fmt(c.leakBits)+' bits'+(c.efficiency===null ? '. At zero observed QBER the ratio is undefined.' : ' ('+fixed(c.efficiency)+'× the reference).') :
    'The Shannon reference and actual disclosure cost appear after reconciliation.');
  const trace=el('correction-trace');
  if (!c) {const li=document.createElement('li');li.textContent='No reconciliation yet.';trace.replaceChildren(li);text('trace-limit','');return;}
  trace.replaceChildren(...c.trace.slice(0,80).map(row=>{
    const li=document.createElement('li');li.textContent=row.kind==='correction' ?
      'Pass '+row.pass+': corrected retained position '+((row.index ?? 0)+1)+'.' :
      'Pass '+row.pass+', '+(row.kind==='search-parity' ? 'binary search' : 'block check')+': '+fmt(row.indicesCount ?? row.indices?.length ?? 0)+
      ' positions; Alice parity '+row.aliceParity+', Bob parity '+row.bobParity+'; '+row.disclosedBits+' public bits.';
    return li;
  }));
  text('trace-limit','Showing '+Math.min(80,c.trace.length)+' of '+fmt(c.traceRows)+' recorded operations. All public parity bits are counted even when the displayed trace is truncated.');
}
function renderBudgetBars(budget:FiniteBudget|null):void {
  const parent=el('budget-bars');parent.replaceChildren();
  if (!budget || !completed() || !state.run?.quotasReached) {
    const p=document.createElement('p');p.textContent='Complete both basis quotas before interpreting the finite-key budget.';parent.append(p);return;
  }
  const r=state.run;const n=budget.n;
  const values:[string,number][]=[
    ['Matching-basis detections',r.counts.sifted],
    ['After discarding surplus Z matches',n+r.sampledIndices.length],
    ['After disclosing X tests',n],
    ['After the information allowance',Math.max(0,n-budget.entropyCost)],
    ['After the fixed disclosure allowance',Math.max(0,n-budget.entropyCost-budget.leakBits)],
    ['After security cost and rounding',budget.outputLength]
  ];
  if (protocolAbort()) values.push(['Output after protocol abort',0]);
  const max=Math.max(1,r.counts.sifted);
  for(let i=0;i<values.length;i++){
    const [label,value]=values[i]; const row=document.createElement('div');row.className='budget-row'+(i===values.length-1?' final':'');
    const heading=document.createElement('div');heading.className='budget-row-label';
    const name=document.createElement('span');name.textContent=label;
    const number=document.createElement('span');number.textContent=fixed(value,i<3 || i===values.length-1 ? 0 : 2)+' bits';heading.append(name,number);
    const track=document.createElement('div');track.className='budget-track';track.setAttribute('aria-hidden','true');
    const fill=document.createElement('div');fill.className='budget-fill';fill.style.width=Math.min(100,100*value/max)+'%';track.append(fill);
    row.append(heading,track);parent.append(row);
  }
}
function protocolAbort():string|null {
  if (state.correction?.status==='leakage-cap-exceeded') return 'Protocol aborted: reconciliation exceeded its precommitted disclosure allowance. Zero usable output; no key released.';
  if (state.extraction?.status==='agreement-failed') return 'Protocol aborted: independent confirmation tags disagree. Zero usable output; no key released.';
  return null;
}
function messageBits():number { return new TextEncoder().encode(el<HTMLTextAreaElement>('message-input').value).length*8; }
function renderRecommendation():void {
  const issue=planInputIssue();
  if(issue){
    const control=button('recommend-signals');control.hidden=true;
    delete control.dataset.signals;delete control.dataset.n;delete control.dataset.k;
    text('next-action',issue);return;
  }
  const current=state.config ?? config(); const needed=messageBits();
  const abort=protocolAbort();
  const available=abort ? 0 : state.otp ? state.otp.keyBits.length-state.otp.cursor : completed() ? state.run!.budget.outputLength : 0;
  const needMore=completed() && (state.run!.status!=='passed' || abort !== null || available<needed);
  const suggestion=Engine.recommendBlock(current,needed);
  button('recommend-signals').hidden=!needMore || suggestion.n===null || suggestion.k===null || suggestion.signalCap===null;
  if (suggestion.n!==null && suggestion.k!==null && suggestion.signalCap!==null) {
    button('recommend-signals').dataset.signals=String(suggestion.signalCap);
    button('recommend-signals').dataset.n=String(suggestion.n); button('recommend-signals').dataset.k=String(suggestion.k);
    text('recommend-signals','Plan n = '+fmt(suggestion.n)+', k = '+fmt(suggestion.k));
  }
  text('next-action',(abort ? abort+' Change the seed or settings and start another run. ' : '')+(needMore ? (suggestion.signalCap ?
    'This message needs '+fmt(needed)+' unused bits. A larger precommitted block uses n = '+fmt(suggestion.n!)+', k = '+fmt(suggestion.k!)+', forecasting '+fmt(suggestion.outputLength)+' bits. '+suggestion.reason :
    suggestion.reason) : completed() ? 'The displayed model length is conditional on successful reconciliation and confirmation. Extraction uses the fixed budget; it cannot replenish a used pad.' :
    'A zero result is a valid outcome. A larger planned experiment can reduce the relative cost of uncertainty.'));
}
function renderBudget():void {
  const r=completed() ? state.run : null; const b=state.extraction?.budget ?? r?.budget ?? null;
  text('budget-n',b ? fmt(b.n) : '0');text('budget-k',b ? fmt(b.k) : '0');
  text('budget-q',pct(b?.qTol ?? config().qTol ?? .02));
  text('budget-mu',b?.mu === null || !b ? '—' : fixed(b.mu,6));
  text('budget-entropy',b ? fixed(b.entropyCost) : '—');text('budget-leak',b ? fmt(b.leakBits) : '—');
  text('budget-security',b ? fixed(b.securityCost,6) : '—');text('budget-output',(b && !protocolAbort() ? fmt(b.outputLength) : '0')+' bits');
  text('teaching-key-bits',fmt(state.extraction?.outputLength ?? 0));
  text('key-balance',fmt(state.otp ? state.otp.keyBits.length-state.otp.cursor : 0));
  text('key-status',planInputIssue() ?? protocolAbort() ?? (!r ? 'Complete a batch to evaluate its fixed protocol plan.' : r.status!=='passed' ? parameterMessage(r) :
    !b!.outputLength ? 'Zero key, protocol stopped. This is a correct outcome: finite-sample, public parity, and security costs leave no output bits. A larger precommitted n and k can change the budget.' :
    'The fixed model budget permits '+fmt(b!.outputLength)+' bits if reconciliation and confirmation succeed.'));
  renderBudgetBars(b);renderRecommendation();
  if(state.scalingAttempted) drawKeyCurve();
}
function renderMessage():void {
  const bits=messageBits();text('message-bytes',fmt(bits/8));text('message-bits',fmt(bits));
}
function renderMilestones():void {
  const flags={...state.learned,deliver:state.delivered};
  for(const [key,done] of Object.entries(flags)){
    const item=el('mission-'+key);item.dataset.complete=String(done);
    const output=item.querySelector('.mission-state');if(output)output.textContent=done ? 'Demonstrated' : 'Not yet demonstrated';
  }
}
function renderButtons():void {
  const busy=state.busy || state.repeating;
  const invalid=planInputIssue()!==null;
  button('run-experiment').disabled=busy || invalid;button('run-batch').disabled=busy || invalid;button('prepare-photon').disabled=busy;
  button('play-toggle').disabled=!state.run || completed() || busy;button('next-photon').disabled=!state.run || completed() || busy;
  button('finish-run').disabled=!state.run || completed() || busy;
  button('reconcile-button').disabled=!completed() || state.run?.status!=='passed' || !!state.correction || busy;
  button('distill-button').disabled=state.correction?.status!=='ready' || !!state.extraction || busy;
  button('send-message').disabled=!state.otp || !messageBits() || busy;
  button('flip-ciphertext').disabled=!state.transit || state.transit.altered || busy;
  button('repeat-runs').disabled=!completed() || busy;
  for(const id of ['save-run-a','save-run-b','download-report'])button(id).disabled=!completed() || busy;
}
function renderAll():void {
  renderPlan();renderCounts();renderBench();renderTranscript();renderLedger();renderReconciliation();
  renderBudget();renderMessage();renderMilestones();renderButtons();drawExperiments();drawComparison();
}
async function reconcile():Promise<void> {
  if (!completed() || !state.run || state.run.status!=='passed' || state.correction || state.busy) return;
  const run=state.run,token=state.generation;state.busy=true;renderButtons();
  text('reconcile-status','Comparing public parities within the fixed disclosure cap…');await pauseTick();
  try {const result=Engine.reconcileFinite(run,rng('cascade'));if(token===state.generation)state.correction=result;}
  catch(error){text('reconcile-status',error instanceof Error ? error.message : String(error));}
  finally{if(token===state.generation){state.busy=false;renderAll();}}
}
async function distill():Promise<void> {
  if (!state.run || !state.correction || state.extraction || state.busy) return;
  const run=state.run,correction=state.correction,token=state.generation;
  state.busy=true;renderButtons();text('distill-status','Checking independent tags, then applying the public Toeplitz seed…');await pauseTick();
  try {
    const result=Engine.extractFiniteKey(run,correction,rng('extract'));
    if(token!==state.generation)return;
    state.extraction=result;text('distill-status',result.message);
    if(result.status==='ready' && result.agreement && result.outputLength>0){
      state.otp=Engine.createOtpState(result.keyBits);state.bobKey=result.bobKeyBits.slice();
      text('teaching-key-preview',result.keyBits.slice(0,64).join('')+(result.outputLength>64?'…':''));
      text('message-status','The teaching key is ready. Each delivery consumes a fresh segment.');
    }else{
      text('teaching-key-preview','No output key');text('message-status','No usable teaching key was released. Review Size the key for the reason and next action.');
    }
  }catch(error){text('distill-status',error instanceof Error ? error.message : String(error));}
  finally{if(token===state.generation){state.busy=false;renderAll();}}
}
function flipCiphertext():void {
  const transit=state.transit;if(!transit||transit.altered)return;
  transit.cipherBytes[0]^=1;transit.altered=true;
  const recovered=Engine.decryptOtp(transit.cipherBytes,transit.keyBits);
  text('ciphertext-output',Array.from(transit.cipherBytes,value=>value.toString(16).padStart(2,'0')).join(' '));
  text('recovered-output',new TextDecoder('utf-8').decode(recovered));
  text('message-checks','PASS · key agreement confirmed earlier. PASS · exact pad length. PASS · Bob’s decryption completed.');
  text('delivery-verdict','DELIVERED, AND ALTERED');
  text('message-status','Bob reads the changed message. His receiver has no integrity warning; this instructor view records the in-transit action.');
  text('alteration-explanation','This one-time pad does not detect changes. Every check it performs still passes because none checks integrity. The altered plaintext is delivered with no warning from the encryption scheme.');
  el('alteration-explanation').hidden=false;
  renderTranscript();renderButtons();
}
function send():void {
  if(!state.otp)return;
  const bytes=new TextEncoder().encode(el<HTMLTextAreaElement>('message-input').value);
  if(!bytes.length)return;
  const remaining=state.otp.keyBits.length-state.otp.cursor;
  if(bytes.length*8>remaining){
    text('message-status','Not enough key: this message needs '+fmt(bytes.length*8)+' unused bits; '+fmt(remaining)+' remain. No bits were consumed.');
    renderRecommendation();return;
  }
  try{
    const delivered=Engine.encryptOtp(state.otp,bytes);
    const keyBits=state.bobKey.slice(delivered.startOffset,delivered.startOffset+delivered.bitLength);
    const recovered=Engine.decryptOtp(delivered.cipherBytes,keyBits);
    state.transit={cipherBytes:delivered.cipherBytes.slice(),keyBits,altered:false};
    text('ciphertext-output',Array.from(delivered.cipherBytes,value=>value.toString(16).padStart(2,'0')).join(' '));
    text('recovered-output',new TextDecoder('utf-8',{fatal:true}).decode(recovered));
    text('message-status','Delivered using '+fmt(delivered.bitLength)+' fresh pad bits. Bob independently decoded the ciphertext; '+fmt(delivered.remainingBits)+' bits remain.');
    text('message-checks','PASS · key agreement confirmed earlier. PASS · exact pad length. PASS · Bob’s decryption completed.');
    text('delivery-verdict','DELIVERED, UNALTERED');
    text('alteration-explanation','');el('alteration-explanation').hidden=true;
    state.delivered=true;renderBudget();renderMilestones();renderTranscript();renderButtons();
  }catch(error){text('message-status','Delivery failed: '+(error instanceof Error ? error.message : String(error)));renderBudget();}
}
const NS='http://www.w3.org/2000/svg';
function svgNode(tag:string, attrs:Record<string,string|number>,content?:string):SVGElement{
  const node=document.createElementNS(NS,tag);for(const [key,value]of Object.entries(attrs))node.setAttribute(key,String(value));
  if(content!==undefined)node.textContent=content;return node;
}
function chartBase(id:string,title:string,description:string):SVGElement{
  const chart=el(id) as unknown as SVGElement;chart.replaceChildren();
  chart.append(svgNode('title',{id:id+'-title'},title),svgNode('desc',{id:id+'-desc'},description),
    svgNode('path',{d:'M66 20V205H690',fill:'none',stroke:'#afc6cd','stroke-width':1}));
  return chart;
}
function drawExperiments():void {
  const rows=state.repeat.length ? state.repeat : completed() ? [{index:1,n:state.run!.sampledIndices.length,errors:state.run!.sampleErrors,qber:state.run!.qber,interval:state.run!.interval}] : [];
  const chart=chartBase('experiment-chart','Observed X-test error rates','Dots show measured error fractions with approximate Wilson 95% intervals. The table gives the same observations; the dashed line is configured readout noise.');
  const max=Math.max(.1,...rows.filter(r=>r.n).map(r=>r.interval.upper*1.15));
  const y=(v:number)=>205-v/max*175,x=(i:number)=>80+i/19*595;
  for(const f of [0,.5,1])chart.append(svgNode('text',{x:57,y:y(f*max)+6,'text-anchor':'end',fill:'#afc6cd','font-size':17},pct(f*max,0)));
  const expected=(state.config ?? config()).noise ?? .01;
  chart.append(svgNode('line',{x1:66,y1:y(expected),x2:690,y2:y(expected),stroke:'#ffe0a3','stroke-dasharray':'6 5','stroke-width':2}));
  for(let i=0;i<rows.length;i++){
    const r=rows[i];if(!r.n || r.qber===null)continue;
    chart.append(svgNode('line',{x1:x(i),x2:x(i),y1:y(r.interval.lower),y2:y(r.interval.upper),stroke:'#a6d8ee','stroke-width':2}),
      svgNode('circle',{cx:x(i),cy:y(r.qber),r:5,fill:'#65e6c6'}));
  }
  chart.append(svgNode('text',{x:375,y:239,'text-anchor':'middle',fill:'#afc6cd','font-size':17},'Repeated batch number · 1 to 20'));
  const body=el('experiment-body');
  if(!rows.length){emptyRow(body,5,'No observations yet.');return;}
  body.replaceChildren(...rows.map(r=>{
    const row=document.createElement('tr');
    for(const v of [String(r.index),fmt(r.n),fmt(r.errors),pct(r.qber),r.n?pct(r.interval.lower)+'–'+pct(r.interval.upper):'Insufficient statistics']){
      const td=document.createElement('td');td.textContent=v;row.append(td);
    }return row;
  }));
}
async function repeatRuns():Promise<void>{
  if(!completed() || !state.config || state.repeating || state.busy)return;
  const chosen={...state.config},seed=state.seed,token=state.generation;
  state.repeating=true;state.repeat=[];renderButtons();
  for(let i=0;i<20;i++){
    await pauseTick();if(token!==state.generation)return;
    const run=Engine.simulateFinite(chosen,Engine.seededRng(seedHash(seed+':repeat:'+i)));
    state.repeat.push({index:i+1,n:run.sampledIndices.length,errors:run.sampleErrors,qber:run.qber,interval:run.interval});
    text('repeat-status','Completed '+(i+1)+' of 20 reproducible batches.');drawExperiments();
  }
  if(token!==state.generation)return;
  state.repeating=false;text('repeat-status','20 reproducible batches. The dots are observed X-test QBER, not a security verdict.');renderButtons();
}
function summary():Summary|null{
  if(!completed() || !state.run || !state.config)return null;
  const r=state.run;
  return {seed:state.seed,settings:{...state.config},sent:r.counts.pulses,detected:r.counts.detected,
    key:r.alice.length,tests:r.sampledIndices.length,errors:r.sampleErrors,qber:r.qber,status:r.status,budget:r.budget.outputLength};
}
function drawComparison():void{
  const fields:[string,(s:Summary)=>string][]=[
    ['Seed',s=>s.seed],['Signals sent',s=>fmt(s.sent)],['Detected',s=>fmt(s.detected)],['Z key candidates',s=>fmt(s.key)],
    ['X test bits',s=>fmt(s.tests)],['X mismatches',s=>fmt(s.errors)],['Observed QBER',s=>pct(s.qber)],
    ['Parameter result',s=>s.status],['Model budget',s=>fmt(s.budget)+' bits']
  ];
  el('comparison-body').replaceChildren(...fields.map(([name,get])=>{
    const row=document.createElement('tr'),th=document.createElement('th');th.scope='row';th.textContent=name;row.append(th);
    for(const item of [state.comparing.a,state.comparing.b]){const td=document.createElement('td');td.textContent=item?get(item):'Not saved';row.append(td);}return row;
  }));
}
function drawKeyCurve():void{
  const issue=planInputIssue();
  if(issue){
    chartBase('key-chart','No forecast for invalid targets',issue);
    text('planning-caption',issue);emptyRow(el('key-curve-body'),4,'Choose valid key and test targets to see the forecast.');return;
  }
  const chosen=state.config ?? config();
  const selectedN=chosen.n ?? 900,selectedK=chosen.k ?? 900;
  if(selectedN<=0 || selectedK<=0)return;
  const ratio=selectedK/selectedN;
  const sizes=[...new Set([460,900,1500,3000,4500,9000,15000,22500,selectedN])].sort((a,b)=>a-b);
  const points=sizes.map(n=>({n,k:Math.max(1,Math.round(n*ratio))})).filter(p=>p.k<=25000)
    .map(p=>Engine.projectKey(chosen,p.n,p.k));
  const chart=chartBase('key-chart','Planned key length versus nominal signal demand','Each forecast point chooses n and k before acquisition. The orange marker is the actual completed run. Nominal signal demand is a mean-count estimate, not a guaranteed stopping time.');
  const maxY=Math.max(100,...points.map(p=>p.budget.outputLength));
  const maxX=Math.max(1000,...points.map(p=>p.approximateSignalsForQuotas ?? 0),state.run?.counts.pulses ?? 0);
  const x=(n:number)=>75+n/maxX*605,y=(n:number)=>205-n/maxY*175;
  for(const f of [0,.5,1])chart.append(svgNode('text',{x:57,y:y(maxY*f)+6,'text-anchor':'end',fill:'#afc6cd','font-size':17},fmt(Math.round(maxY*f))));
  chart.append(svgNode('polyline',{points:points.filter(p=>p.approximateSignalsForQuotas!==null).map(p=>x(p.approximateSignalsForQuotas!)+','+y(p.budget.outputLength)).join(' '),fill:'none',stroke:'#a6d8ee','stroke-width':2}));
  for(const p of points)if(p.approximateSignalsForQuotas!==null)chart.append(svgNode('circle',{cx:x(p.approximateSignalsForQuotas),cy:y(p.budget.outputLength),r:4,fill:'#65e6c6'}));
  if(completed() && state.run)chart.append(svgNode('circle',{cx:x(state.run.counts.pulses),cy:y(protocolAbort()?0:state.run.budget.outputLength),r:7,fill:'#ffe0a3'}));
  chart.append(svgNode('text',{x:375,y:239,'text-anchor':'middle',fill:'#afc6cd','font-size':17},'Nominal signals for each block · 0 to '+fmt(Math.round(maxX))));
  text('planning-caption','Forecasts grow the chosen n/k ratio at Q = '+pct(chosen.qTol ?? .02)+'. Nominal signals = (√n + √k)² / transmission. '+(completed()?'The orange point shows this run’s actual '+fmt(state.run!.counts.pulses)+' signals and model output. ':'')+'Increasing the browser cap alone does not change a completed block’s bound.');
  el('key-curve-body').replaceChildren(...points.map(p=>{
    const row=document.createElement('tr');row.classList.toggle('selected',p.plan.keyTarget===selectedN && p.plan.testTarget===selectedK);
    for(const v of [fmt(p.plan.keyTarget),fmt(p.plan.testTarget),p.approximateSignalsForQuotas===null?'Unavailable':fmt(Math.ceil(p.approximateSignalsForQuotas)),fmt(p.budget.outputLength)]){const td=document.createElement('td');td.textContent=v;row.append(td);}return row;
  }));
}
function checkMeasurement():void{
  const answer=select('prediction-measurement').value;if(!answer){text('measurement-feedback','Choose a prediction first.');return;}
  const same=numeric('manual-alice-basis')===numeric('manual-bob-basis');
  const correct=answer===(same?'certain':'equal');state.learned.measure=correct;
  text('measurement-feedback',correct ? (same?'Correct. Matching ideal bases reproduce Alice’s bit.':'Correct. With incompatible bases, either outcome has probability one half.') :
    same?'These bases match. In this ideal manual example Bob gets Alice’s prepared bit, not a random or opposite bit.':'Incompatible bases do not force the opposite bit. The two outcomes are equally likely.');
  renderMilestones();
}
function checkSifting():void{
  const answer=select('prediction-sifting').value;if(!answer){text('sifting-feedback','Choose an explanation first.');return;}
  state.learned.sift=answer==='key-basis';
  text('sifting-feedback',state.learned.sift?'Correct. This protocol reserves Z matches for key material and discloses X matches for testing.':
    answer==='keep-all'?'A detection can use incompatible bases. Those events are discarded; they cannot become key bits.':
    'Matching bases are necessary, but the two bases have separate jobs in this finite-key protocol. X results are public tests; selected Z results remain key candidates.');
  renderMilestones();
}
function checkScaling():void{
  const answer=select('prediction-scaling').value;if(!answer){text('scaling-feedback','Commit a prediction before revealing the curve.');return;}
  state.scalingAttempted=true;state.learned.scale=answer==='depends';el('planning-results').hidden=false;
  text('scaling-feedback',state.learned.scale?'Correct. The cap only limits acquisition. Once the same n and k are reached, a larger cap leaves the bound unchanged. Larger precommitted blocks change finite-sample and fixed costs; compare their forecasts.':
    answer==='exactly-double'?'A cap is not a sample size. Doubling it may let an incomplete block finish, but it does not change the bound for fixed n and k. The curve instead compares larger precommitted blocks and their nominal signal demand.':
    'Finite experiments can permit a positive output under the stated model. The small default run is too costly, but larger plans can cross the zero-key boundary.');
  drawKeyCurve();renderMilestones();
}
function downloadReport():void{
  if(!completed() || !state.run)return;
  const r=state.run,c=state.correction;
  const report={
    schema:'quantum-link-experiment/v2',protocol:'BB84 finite-block teaching model',seed:state.seed,settings:state.config,
    plan:r.plan,counts:r.counts,status:r.status,
    sample:{basis:'X',n:r.sampledIndices.length,errors:r.sampleErrors,qber:r.qber,wilson95:r.interval},
    budget:r.budget,reconciliation:c?{status:c.status,corrections:c.correctionCount,actualParityBits:c.leakBits,chargedCap:c.chargedLeakBits,paddingBits:c.paddingBits,firstBlockSize:c.firstBlockSize,shannonReference:c.shannonLimit}:null,
    extraction:state.extraction?{status:state.extraction.status,agreement:state.extraction.agreement,outputLength:state.extraction.outputLength}:null,
    usage:{consumedBits:state.otp?.cursor ?? 0,remainingBits:state.otp?state.otp.keyBits.length-state.otp.cursor:0},
    delivery:state.transit?{status:state.transit.altered?'delivered-and-altered':'delivered-unaltered',integrityCheckAvailable:false}:null,
    repeatedBatches:state.repeat,comparison:state.comparing,eveComparison:eveExhibit.report(),conclusion:el<HTMLTextAreaElement>('report-conclusion').value,
    limitations:['Public replay seeds provide no secrecy.','Trusted ideal single-photon model; no physical hardware or authenticated transport.','Gross model output; authentication-key cost is outside this simulation.','Wilson intervals are descriptive, not the finite-key proof.']
  };
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='quantum-link-experiment.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
for(const name of tabs){
  const tab=el('tab-'+name);
  tab.addEventListener('click',event=>{event.preventDefault();showTab(name,false,'push');});
  tab.addEventListener('keydown',event=>{
    const key=event.key;if(!['ArrowLeft','ArrowRight','Home','End'].includes(key))return;
    event.preventDefault();const index=tabs.indexOf(name);
    const next=key==='Home'?0:key==='End'?tabs.length-1:(index+(key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    showTab(tabs[next],true);
  });
}
function followHash():void {showTab(tabFromHash(),false,'none');}
window.addEventListener('hashchange',followHash);window.addEventListener('popstate',followHash);
input('view-full').addEventListener('change',()=>showTab(state.tab));
document.querySelectorAll<HTMLButtonElement>('[data-go]').forEach(control=>control.addEventListener('click',()=>showTab(control.dataset.go as Tab,true,'push')));
for(const id of ['experiment-seed','key-target','test-target','pulse-count','loss-rate','noise-rate','qber-tolerance','security-epsilon']){
  el(id).addEventListener('input',settingsChanged);el(id).addEventListener('change',settingsChanged);
}
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(control=>control.addEventListener('click',()=>{
  const preset=control.dataset.preset;
  input('loss-rate').value=preset==='clear'?'0':preset==='lossy'?'65':'10';
  input('noise-rate').value=preset==='noisy'?'4':preset==='clear'?'0':'1';
  settingsChanged();
}));
for(const id of ['manual-alice-bit','manual-alice-basis','manual-bob-basis'])el(id).addEventListener('change',()=>{
  state.manual=null;state.manualStage=0;state.mode='manual';state.learned.measure=false;
  text('measurement-feedback','The manual choices changed. Make a new prediction and send one photon.');renderBench();renderMilestones();
});
button('prepare-photon').addEventListener('click',makeManual);
button('run-experiment').addEventListener('click',()=>void beginRun());
button('run-batch').addEventListener('click',()=>void beginRun());
button('photon-next').addEventListener('click',()=>{if(state.manual){state.manualStage=Math.min(4,state.manualStage+1);renderBench();}});
button('photon-back').addEventListener('click',()=>{if(state.manual){state.manualStage=Math.max(0,state.manualStage-1);renderBench();}});
button('return-batch').addEventListener('click',()=>{state.mode='batch';renderBench();showTab('experiment',true,'push');});
button('play-toggle').addEventListener('click',play);
button('next-photon').addEventListener('click',()=>reveal(state.revealed+1));
button('finish-run').addEventListener('click',()=>{if(state.run)reveal(state.run.events.length);});
button('reconcile-button').addEventListener('click',()=>void reconcile());
button('distill-button').addEventListener('click',()=>void distill());
button('send-message').addEventListener('click',send);
button('flip-ciphertext').addEventListener('click',flipCiphertext);
button('repeat-runs').addEventListener('click',()=>void repeatRuns());
button('ledger-prev').addEventListener('click',()=>{state.page--;renderLedger();});
button('ledger-next').addEventListener('click',()=>{state.page++;renderLedger();});
button('ledger-follow').addEventListener('click',()=>{const rows=filteredEvents();const index=rows.findIndex(e=>e.id===state.selected);state.page=index<0?0:Math.floor(index/24);renderLedger();});
select('ledger-filter').addEventListener('change',()=>{state.page=0;renderLedger();});
button('save-run-a').addEventListener('click',()=>{state.comparing.a=summary();drawComparison();});
button('save-run-b').addEventListener('click',()=>{state.comparing.b=summary();drawComparison();});
button('check-measurement').addEventListener('click',checkMeasurement);
button('check-sifting').addEventListener('click',checkSifting);
button('check-scaling').addEventListener('click',checkScaling);
button('download-report').addEventListener('click',downloadReport);
el('message-input').addEventListener('input',()=>{renderMessage();renderRecommendation();renderButtons();});
button('recommend-signals').addEventListener('click',()=>{
  // A copy: settingsChanged() works out the next suggestion and rewrites the button's own values.
  const data={...button('recommend-signals').dataset};if(!data.signals || !data.n || !data.k)return;
  select('pulse-count').value=data.signals;input('key-target').value=data.n;input('test-target').value=data.k;settingsChanged();showTab('experiment',true,'push');
  text('run-status','Larger block selected: n = '+fmt(Number(data.n))+', k = '+fmt(Number(data.k))+'. Review the fixed settings, then start a new batch. The forecast is not a guaranteed outcome.');
});
renderAll();showTab(tabFromHash(),false,'none');
