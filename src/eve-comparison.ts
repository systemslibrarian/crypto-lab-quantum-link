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
export interface EveLinkSeeds {
  batch: string;
  eve: string;
  cascade: string;
  extract: string;
}
export interface EvePairResult {
  scenario: EveScenario;
  links: [EveLinkResult,EveLinkResult];
  evePosition: 0 | 1;
  /** Instructor replay material. The UI exports it only after the reveal. */
  seeds: [EveLinkSeeds,EveLinkSeeds];
}
export interface EveRandomSource {
  getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer>;
}
function seedHash(value: string): number {
  let h=2166136261;
  for (const ch of value) { h ^= ch.codePointAt(0) ?? 0; h=Math.imul(h,16777619); }
  return h>>>0;
}
function freshSeed(random: EveRandomSource): string {
  return Array.from(random.getRandomValues(new Uint32Array(4)),value=>value.toString(16).padStart(8,'0')).join('');
}
function freshPosition(random: EveRandomSource): 0|1 {
  return (random.getRandomValues(new Uint32Array(1))[0]! & 1) as 0|1;
}
function runLink(scenario: EveScenario, seeds: EveLinkSeeds, eve: boolean): EveLinkResult {
  const config: FiniteConfig = {...scenario.config,noise:eve ? 0 : scenario.noise};
  const base = seededRng(seedHash(seeds.batch));
  if (eve) {
    // Every link and every role has its own freshly seeded random stream.
    const eveChannel = createEveChannel(scenario.eveFraction,seededRng(seedHash(seeds.eve)));
    const run = simulateFinite(config,base,eveChannel);
    const reconciliation = reconcileFinite(run,seededRng(seedHash(seeds.cascade)));
    const extraction = extractFiniteKey(run,reconciliation,seededRng(seedHash(seeds.extract)));
    return {run,reconciliation,extraction,notebook:readEveNotebook(eveChannel,run.events),eveFraction:scenario.eveFraction};
  }
  const run = simulateFinite(config,base);
  const reconciliation = reconcileFinite(run,seededRng(seedHash(seeds.cascade)));
  const extraction = extractFiniteKey(run,reconciliation,seededRng(seedHash(seeds.extract)));
  return {run,reconciliation,extraction,notebook:[],eveFraction:0};
}
export function runEvePair(name: EveScenarioName, random: EveRandomSource = globalThis.crypto): EvePairResult {
  if (!random?.getRandomValues) throw new Error('This comparison requires crypto.getRandomValues for fresh run randomness.');
  const scenario = EVE_SCENARIOS[name];
  const evePosition = freshPosition(random);
  const seeds: [EveLinkSeeds,EveLinkSeeds] = [
    {batch:freshSeed(random),eve:freshSeed(random),cascade:freshSeed(random),extract:freshSeed(random)},
    {batch:freshSeed(random),eve:freshSeed(random),cascade:freshSeed(random),extract:freshSeed(random)},
  ];
  return {scenario,evePosition,seeds,links:[
    runLink(scenario,seeds[0],evePosition===0),
    runLink(scenario,seeds[1],evePosition===1),
  ]};
}
