import { simulateFinite, reconcileFinite, extractFiniteKey, seededRng } from './engine';
import { createEveChannel, readEveNotebook } from './eve';
import type { EveNotebookRow } from './eve';
import type { FiniteConfig, FiniteRun, FiniteReconciliation, FiniteExtraction } from './types';

export type EveScenarioName = 'quiet' | 'loud' | 'full';
export interface EveScenario {
  label: string;
  noise: number;
  eveFraction: number;
  config: FiniteConfig;
}
export const EVE_SCENARIOS: Record<EveScenarioName,EveScenario> = {
  quiet: {
    label:'Quiet pair', noise:0.01, eveFraction:0.04,
    config:{n:3000,k:3000,pulses:16384,loss:0.1,qTol:0.02,epsSec:1e-6,epsCor:1e-6},
  },
  loud: {
    label:'Loud pair', noise:0.05, eveFraction:0.20,
    config:{n:900,k:900,pulses:8192,loss:0.1,qTol:0.07,epsSec:1e-6,epsCor:1e-6},
  },
  full: {
    label:'Eve on every photon', noise:0.25, eveFraction:1,
    config:{n:900,k:900,pulses:8192,loss:0.1,qTol:0.07,epsSec:1e-6,epsCor:1e-6},
  },
};
export interface EveLinkResult {
  run: FiniteRun;
  reconciliation: FiniteReconciliation;
  extraction: FiniteExtraction;
  notebook: EveNotebookRow[];
  eveFraction: number;
}
export interface EvePairResult {
  scenario: EveScenario;
  links: [EveLinkResult,EveLinkResult];
  evePosition: 0 | 1;
}
function seedHash(value: string): number {
  let h=2166136261;
  for (const ch of value) { h ^= ch.codePointAt(0) ?? 0; h=Math.imul(h,16777619); }
  return h>>>0;
}
function runLink(scenario: EveScenario, seed: string, eve: boolean): EveLinkResult {
  const config: FiniteConfig = {...scenario.config,noise:eve ? 0 : scenario.noise};
  const base = seededRng(seedHash(seed+':batch'));
  if (eve) {
    // Eve's stream is independent of Alice, Bob, loss and post-processing.
    const eveChannel = createEveChannel(scenario.eveFraction,seededRng(seedHash(seed+':eve')));
    const run = simulateFinite(config,base,eveChannel);
    const reconciliation = reconcileFinite(run,seededRng(seedHash(seed+':cascade')));
    const extraction = extractFiniteKey(run,reconciliation,seededRng(seedHash(seed+':extract')));
    return {run,reconciliation,extraction,notebook:readEveNotebook(eveChannel,run.events),eveFraction:scenario.eveFraction};
  }
  const run = simulateFinite(config,base);
  const reconciliation = reconcileFinite(run,seededRng(seedHash(seed+':cascade')));
  const extraction = extractFiniteKey(run,reconciliation,seededRng(seedHash(seed+':extract')));
  return {run,reconciliation,extraction,notebook:[],eveFraction:0};
}
export function runEvePair(name: EveScenarioName, seed: string, evePosition: 0|1): EvePairResult {
  const scenario = EVE_SCENARIOS[name];
  return {scenario,evePosition,links:[
    runLink(scenario,seed,evePosition===0),
    runLink(scenario,seed,evePosition===1),
  ]};
}
