import { measurePhoton } from './channel';
import { createEveChannel, readEveNotebook } from './eve';
import { runEvePair, EVE_SCENARIOS } from './eve-comparison';
import type { EveLinkResult, EvePairResult, EveScenarioName } from './eve-comparison';

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const value=document.getElementById(id);
  if(!value)throw new Error('Missing Eve exhibit element: '+id);
  return value as T;
}
const text=(id:string,value:unknown):void=>{el(id).textContent=String(value);};
const button=(id:string):HTMLButtonElement=>el<HTMLButtonElement>(id);
const select=(id:string):HTMLSelectElement=>el<HTMLSelectElement>(id);
const input=(id:string):HTMLInputElement=>el<HTMLInputElement>(id);
const fmt=(value:number):string=>value.toLocaleString('en-US');
const pct=(value:number|null,digits=2):string=>value===null?'Insufficient statistics':(100*value).toFixed(digits)+'%';
export function eveLinkStatus(link:EveLinkResult):string {
  switch(link.extraction.status) {
    case 'excessive-errors':return 'Stopped early: observed test error exceeds the preselected tolerance.';
    case 'insufficient-statistics':return 'Stopped early: the precommitted key and test quotas were not both reached.';
    case 'leakage-cap-exceeded':return 'Stopped early: reconciliation exceeded its precommitted disclosure cap; no key released.';
    case 'agreement-failed':return 'Stopped early: independent confirmation tags disagree; no key released.';
    case 'budget-empty':return 'Acquisition and reconciliation completed; zero key fits under the fixed finite-key bound.';
    case 'ready':return 'Acquisition, reconciliation and confirmation passed.';
  }
}
const descriptions:Record<EveScenarioName,string>={
  quiet:'Quiet pair: ordinary 1% noise versus Eve on 4% of photons. Both plans use n = k = 3,000, Q = 2% and 10% loss; both normally extract the same 480-bit teaching key.',
  loud:'Loud pair: ordinary 5% noise versus Eve on 20% of photons. Both plans use n = k = 900, Q = 7% and 10% loss; the conservative finite-key accounting gives zero key on both.',
  full:'Full interception: ordinary 25% readout flips versus Eve measuring every photon. Both plans use n = k = 900, Q = 7% and 10% loss; the observed test error normally exceeds tolerance, so the run stops with zero key.',
};

export interface EveExhibit {
  reset(): void;
  report(): unknown;
}
export function mountEveExhibit():EveExhibit {
  let scenario:EveScenarioName='quiet',pair:EvePairResult|null=null;
  let guess:0|1|null=null,revealed=false,predictionsChecked=false;

  function render():void {
    for(const name of Object.keys(EVE_SCENARIOS) as EveScenarioName[]) {
      const control=document.querySelector<HTMLButtonElement>('[data-eve-scenario="'+name+'"]')!;
      control.setAttribute('aria-pressed',String(name===scenario));
    }
    text('eve-scenario-description',descriptions[scenario]);
    for(let position=0;position<2;position++) {
      const link=pair?.links[position];
      text('link-'+position+'-qber',link?pct(link.run.qber):'—');
      text('link-'+position+'-key',link?fmt(link.extraction.outputLength)+' bits':'—');
      text('link-'+position+'-signals',link?fmt(link.run.counts.pulses):'—');
      text('link-'+position+'-status',link?eveLinkStatus(link):'No run yet.');
      text('link-'+position+'-model',!pair?'Run a comparison; the cause stays hidden until you commit a guess.':revealed?
        position===pair.evePosition?'Eve intercept-resend on '+pct(pair.scenario.eveFraction,0)+' of photons · no Bob readout noise':
          'Ordinary Bob readout noise · '+pct(pair.scenario.noise,0)+' · no Eve':'Cause hidden until you commit a guess.');
    }
    input('eve-guess-0').disabled=!pair||revealed;input('eve-guess-1').disabled=!pair||revealed;
    button('reveal-eve').disabled=!pair||guess===null||!predictionsChecked||revealed;
    if(!revealed) {
      text('eve-totals','');el('eve-totals').hidden=true;
      el('eve-notebook-body').replaceChildren();
      text('eve-notebook-caption','Commit a guess to open the notebook.');
      el('eve-notebook').removeAttribute('open');
    }
  }
  function clearComparison(message?:string):void {
    pair=null;guess=null;revealed=false;predictionsChecked=false;
    input('eve-guess-0').checked=false;input('eve-guess-1').checked=false;
    select('prediction-full-eve').value='';select('prediction-five-qber').value='';
    text('eve-full-feedback','Predict the full-interception error rate.');
    text('eve-qber-feedback','Decide what a 5% QBER can establish.');
    text('eve-reveal-status','Check both predictions and choose a link. The answer is not rendered before you commit.');
    text('eve-run-status',message??'Run the two links before making your predictions and guess.');
    render();
  }
  async function run():Promise<void> {
    button('run-eve-pair').disabled=true;
    text('eve-run-status','Running both links through acquisition, reconciliation, confirmation and extraction…');
    await new Promise<void>(resolve=>setTimeout(resolve,0));
    try {
      pair=runEvePair(scenario);
      guess=null;revealed=false;predictionsChecked=false;
      input('eve-guess-0').checked=false;input('eve-guess-1').checked=false;
      select('prediction-full-eve').value='';select('prediction-five-qber').value='';
      text('eve-full-feedback','Predict the full-interception error rate.');
      text('eve-qber-feedback','Decide what a 5% QBER can establish.');
      text('eve-run-status','Both links completed the real pipeline. Their positions were assigned at random. Make both predictions and commit a guess.');
      text('eve-reveal-status','The models and notebook remain undisclosed. Check both predictions and choose Link 1 or Link 2.');
      render();
    } catch(error) {
      pair=null;text('eve-run-status',error instanceof Error?error.message:String(error));render();
    } finally {button('run-eve-pair').disabled=false;}
  }
  function checkPredictions():void {
    const full=select('prediction-full-eve').value,five=select('prediction-five-qber').value;
    if(!full||!five){predictionsChecked=false;text('eve-full-feedback','Answer both questions before the reveal.');render();return;}
    predictionsChecked=true;
    text('eve-full-feedback',full==='25'?'Correct. Eve chooses the wrong basis half the time; Bob then differs from Alice half of those times: 1/2 × 1/2 = 1/4 = 25%.':
      full==='every-wrong'?'Not every wrong-basis event becomes an error. Wrong basis: 1/2. Bob then differs from Alice: 1/2. Together: 1/2 × 1/2 = 1/4 = 25%.':
      'Even after a wrong-basis measurement, Bob can match Alice by luck. The two halves multiply: 1/2 × 1/2 = 1/4 = 25%.');
    text('eve-qber-feedback',five==='cannot'?'Correct. Ordinary 5% readout noise and Eve on 20% of photons have the same expected QBER and the same full joint distribution in these two models.':
      'The rate alone cannot identify its cause. Ordinary 5% noise and Eve on 20% of photons predict the same QBER; Alice and Bob conservatively charge every error to Eve.');
    render();
  }
  function reveal():void {
    if(!pair||guess===null||!predictionsChecked||revealed)return;
    revealed=true;
    const actual=pair.evePosition;
    text('eve-reveal-status','Eve was Link '+(actual+1)+'. Your guess was '+(guess===actual?'correct.':'not correct.')+' The two expected observations are identical; a single finite sample can still differ by chance.');
    const eve=pair.links[actual],rows=eve.notebook,sifted=rows.filter(row=>row.sifted);
    const matches=sifted.filter(row=>row.basis===row.aliceBasis).length;
    const changed=sifted.filter(row=>row.bobChanged).length;
    text('eve-totals','Eve measured '+fmt(rows.length)+' photons. On '+fmt(eve.run.counts.sifted)+' sifted detections ('+fmt(eve.run.counts.sampled)+' of them X tests): observed X-test QBER '+pct(eve.run.qber)+' versus prediction '+pct(pair.scenario.eveFraction/4)+'; Eve’s basis matched Alice’s on '+fmt(matches)+' sifted events ('+pct(eve.run.counts.sifted?matches/eve.run.counts.sifted:null)+') versus prediction '+pct(pair.scenario.eveFraction/2)+'. Bob’s bit changed on '+fmt(changed)+' intercepted sifted events. Notebook predictions are expectations, not exact per-seed quotas.');
    el('eve-totals').hidden=false;
    text('eve-notebook-caption','Revealed Eve link · '+fmt(rows.length)+' intercepted photons; showing up to 250 instructor rows.');
    const body=el('eve-notebook-body');
    body.replaceChildren(...rows.slice(0,250).map(row=>{
      const tr=document.createElement('tr');
      const values=[row.id+1,'Bit '+row.aliceBit+' · '+row.aliceBasis,row.basis,String(row.result),row.resentBasis+' · bit '+row.resentBit+' · '+row.resentAngle+'°',row.bobBasis,row.bobBit===null?'—':String(row.bobBit),row.bobChanged===null?'No detection':row.bobChanged?'Yes':'No'];
      for(const value of values){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}
      return tr;
    }));
    el('eve-notebook').setAttribute('open','');
    render();
  }
  function play(kind:string):void {
    const intercepted=kind!=='safe';
    const eveDraws=intercepted?(kind==='right'?[0,0,0]:kind==='wrong'?[0,0.999,0.999]:[0,0.999,0]):[0.999];
    const bobDraw=kind==='wrong'?0.999:0;
    const eve=createEveChannel(intercepted?1:0,()=>eveDraws.shift()??0);
    const main=[0,bobDraw,0.999];
    const event=measurePhoton({id:0,aliceBit:0,aliceBasis:0,bobBasis:0,loss:0,noise:0},()=>main.shift()??0,eve);
    const row=readEveNotebook(eve,[event])[0];
    if(!row) {
      text('eve-play-result','Not intercepted: Eve has no measurement and no new state. Alice’s original |0⟩ reaches Bob, whose '+event.bobBasis+' result is '+event.bobBit+'.');
      return;
    }
    const outcome=row.basis===row.aliceBasis?'Right basis':event.bobBit===row.aliceBit?'Wrong basis, lucky Bob':'Wrong basis';
    const explanation=row.basis===row.aliceBasis?'The resent state matches Eve’s measurement and Bob’s bit is unchanged.':
      event.bobBit===row.aliceBit?'Bob’s bit matches Alice’s '+row.aliceBit+' by luck, not because Eve left the state untouched.':
        'Alice’s '+row.aliceBit+' became Bob’s '+event.bobBit+'.';
    text('eve-play-result',outcome+': Eve measures '+row.basis+' and gets '+row.result+', resends '+row.resentBasis+' bit '+row.resentBit+
      ' ('+row.resentAngle+'°), and Bob’s '+event.bobBasis+' result is '+event.bobBit+'. '+explanation);
  }

  document.querySelectorAll<HTMLButtonElement>('[data-eve-scenario]').forEach(control=>control.addEventListener('click',()=>{
    scenario=control.dataset.eveScenario as EveScenarioName;clearComparison('Scenario selected. Run both links with equal loss, plans and tolerance.');
  }));
  button('run-eve-pair').addEventListener('click',()=>void run());
  button('check-eve-predictions').addEventListener('click',checkPredictions);
  for(const id of ['prediction-full-eve','prediction-five-qber'])select(id).addEventListener('change',()=>{predictionsChecked=false;render();});
  for(const position of [0,1] as const)input('eve-guess-'+position).addEventListener('change',()=>{guess=position;render();});
  button('reveal-eve').addEventListener('click',reveal);
  document.querySelectorAll<HTMLButtonElement>('[data-eve-play]').forEach(control=>control.addEventListener('click',()=>play(control.dataset.evePlay!)));
  render();
  return {
    reset:()=>clearComparison(),
    report:()=>!pair?null:!revealed?{scenario:pair.scenario.label,revealed:false}:{
      scenario:pair.scenario.label,revealed:true,evePosition:pair.evePosition,guess,correct:guess===pair.evePosition,seeds:pair.seeds,
      links:pair.links.map((link,position)=>({position:position+1,model:position===pair?.evePosition?'intercept-resend':'ordinary-readout-noise',qber:link.run.qber,keyBits:link.extraction.outputLength,status:link.extraction.status,acquisitionStatus:link.run.status})),
    },
  };
}
