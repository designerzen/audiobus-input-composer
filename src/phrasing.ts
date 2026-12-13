import type { Material } from './engines.js';
import { mod, random } from './theory.js';

interface Phrasing {
  amount: number;
  bar: number;
  motif: readonly number[];
  rhythm: readonly number[];
  seed: string;
  hook: boolean;
  breath: boolean;
  alteredChord: boolean;
}

// Choose once per theme. Changing energy, generator or variation keeps this rhythmic identity.
const CALLS = [
  [1, 0, 1, 1, 0, 1, 0, 0],
  [1, 0, 0, 1, 1, 0, 1, 0],
  [1, 1, 0, 0, 1, 1, 0, 0],
  [1, 0, 1, 0, 0, 1, 1, 0],
  [1, 0, 1, 0, 1, 0, 0, 1],
] as const;
export function callRhythm(seed: string): readonly number[] {
  return CALLS[Math.floor(random(`${seed}:call`)() * CALLS.length)];
}

/** Preserve the pulse while varying how often the melody departs from a recognisable call. */
export function shapeReply(source: Material, p: Phrasing): Material {
  const { bar, amount, motif, hook, rhythm } = p;
  const degrees = [...source.degrees], gates = [...source.gates];
  const changes: string[] = [];
  const opening = bar % 4 === 0;
  const rng = random(p.seed);
  if (hook || amount < .5) {
    // A recurring rhythm survives reharmonisation. Strong beats are still realised against the current chord.
    let note = 1;
    for (let i = 1; i < 8; i++) {
      if (hook || rng() < 1 - amount * 2) {
        gates[i] = rhythm[i];
        degrees[i] = mod(motif[note % motif.length], 7);
      }
      note += rhythm[i];
    }
    changes.push(hook ? 'refrain hook' : 'familiar rhythm');
  }
  if (amount > .5 && !hook) {
    // Avoid stacking a melodic surprise on an altered chord. Move an attack instead of adding a new one.
    const freedom = (amount - .5) * 2 * (p.alteredChord ? .25 : opening ? .5 : 1);
    for (const i of [2, 4, 6]) {
      if (rng() >= freedom) continue;
      if (gates[i] && !gates[i - 1]) {
        gates[i - 1] = 1; gates[i] = 0; degrees[i - 1] = degrees[i];
      } else if (gates[i - 1]) {
        degrees[i - 1] = mod(degrees[i] + (rng() < .5 ? -1 : 1), 7);
      } else if (!gates[i] && gates[i + 1]) {
        gates[i] = 1; gates[i + 1] = 0; degrees[i] = degrees[i + 1];
      }
    }
    changes.push('displaced reply');
  }
  if (p.breath) {
    gates[6] = gates[7] = 0;
    changes.push('breath for an answer');
  }
  return { degrees, gates, explanation: [source.explanation, ...changes].join(', ') };
}
