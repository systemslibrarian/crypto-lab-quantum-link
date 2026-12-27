import { measurePolarization } from '../engine.mjs';
import { preparePhoton, transmitPhoton } from './channel';
import type { ChannelArrival, PhotonChannel, PreparedPhoton } from './channel';
import type { Basis, Bit, PhotonEvent, Rng } from './types';

export interface EveMeasurement {
  id: number;
  basisIndex: Bit;
  basis: Basis;
  result: Bit;
  resentBit: Bit;
  resentBasis: Basis;
  resentAngle: number;
}
export interface EveNotebookRow extends EveMeasurement {
  aliceBit: number;
  aliceBasis: Basis;
  bobBasis: Basis;
  bobBit: number | null;
  bobChanged: boolean | null;
  sifted: boolean;
}
export interface EveChannel extends PhotonChannel {
  readonly fraction: number;
  readonly measurements: EveMeasurement[];
}
function randomUnit(rng: Rng): number {
  const value = rng();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('RNG must return a number in [0,1)');
  return value;
}
function checkedFraction(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError('Eve fraction must be between 0 and 1');
  return value;
}

/**
 * Ideal four-state intercept-resend. Eve has an independent RNG: transmission
 * loss remains on the ordinary channel RNG, while interception, basis choice
 * and Eve's measurement consume only her own stream.
 */
export function createEveChannel(fraction: number, eveRng: Rng): EveChannel {
  const f = checkedFraction(fraction);
  const measurements: EveMeasurement[] = [];
  const channel = ((photon: PreparedPhoton, loss: number, rng: Rng): ChannelArrival => {
    if (randomUnit(eveRng) >= f) return transmitPhoton(photon, loss, rng);
    const basisIndex = (randomUnit(eveRng) < 0.5 ? 0 : 1) as Bit;
    const result = measurePolarization(photon.angle, basisIndex * 45, eveRng) as Bit;
    // Never forward Alice's bit or basis as the resent state. The new photon
    // is prepared from Eve's own basis and actual measurement result.
    const resent = preparePhoton({id:photon.id, aliceBit:result, aliceBasis:basisIndex, bobBasis:0});
    measurements.push({id:photon.id, basisIndex, basis:resent.basis, result,
      resentBit:resent.bit, resentBasis:resent.basis, resentAngle:resent.angle});
    return transmitPhoton(resent, loss, rng);
  }) as EveChannel;
  Object.defineProperties(channel, {
    fraction: {value:f, enumerable:true},
    measurements: {value:measurements, enumerable:true},
  });
  return channel;
}

/** Instructor-only notebook, joined to Bob's actual events after acquisition. */
export function readEveNotebook(channel: EveChannel, events: readonly PhotonEvent[]): EveNotebookRow[] {
  const byId = new Map(events.map(event => [event.id,event]));
  return channel.measurements.map(row => {
    const event = byId.get(row.id);
    if (!event) throw new Error('Eve notebook refers to an unknown photon');
    return {...row, aliceBit:event.aliceBit, aliceBasis:event.aliceBasis,
      bobBasis:event.bobBasis, bobBit:event.bobBit,
      bobChanged:event.detected ? event.bobBit !== event.aliceBit : null,
      sifted:event.detected && event.matched};
  });
}
