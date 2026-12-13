import type { Meter, Phrase } from './types.js';
import type { Add } from './parts.js';
import { clamp, mod } from './theory.js';

// Four structural positions in each generator pattern. Map them to the meter's
// pulses and subdivisions, preserving the end of the bar for pickups and fills.
const layouts = {
  '4/4': { positions: [0, 1, 2, 3, 4], groups: [0, 1, 2, 3], signature: [4, 2, 24] },
  '3/4': { positions: [0, 1, 2, 2.5, 3], groups: [0, 1, 2], signature: [3, 2, 24] },
  '6/8': { positions: [0, 1, 1.5, 2.5, 3], groups: [0, 1.5], signature: [6, 3, 36] },
  '7/8': { positions: [0, 1, 2, 3, 3.5], groups: [0, 1, 2], signature: [7, 3, 12] },
} as const;

export const beatsPerBar = (meter: Meter = '4/4'): number => layouts[meter].positions[4];
export const timeSignature = (meter: Meter = '4/4') => layouts[meter].signature;
export const groupStarts = (meter: Meter = '4/4'): readonly number[] => layouts[meter].groups;
export function isStrongBeat(position: number, meter: Meter = '4/4'): boolean {
  const anchors = meter === '4/4' ? [0, 2] : groupStarts(meter);
  return anchors.some(beat => Math.abs(beat - position) < .015);
}

// A captured onset is already in performed meter. Invert the pattern map before rendering it.
export function patternOffset(beat: number, meter: Meter = '4/4'): number {
  const { positions } = layouts[meter];
  for (let i = 0; i < 4; i++) {
    if (beat <= positions[i + 1]) return i + (beat - positions[i]) / (positions[i + 1] - positions[i]);
  }
  return 4;
}

export function performedOffset(offset: number, meter: Meter = '4/4'): number {
  const { positions } = layouts[meter];
  const i = Math.floor(offset);
  return positions[i] + (offset - i) * (positions[i + 1] - positions[i]);
}

/** Convert structural positions and both ends of sustained notes, including holds across bar lines. */
export function applyMeter(phrase: Phrase): void {
  const { meter } = phrase.options;
  if (!meter || meter === '4/4') return;
  const span = beatsPerBar(meter);
  const convert = (at: number) => {
    const local = at - phrase.start;
    const bar = Math.floor(local / 4);
    return phrase.start + bar * span + performedOffset(local - bar * 4, meter);
  };
  for (const event of phrase.events) {
    const end = convert(event.start + event.duration);
    event.start = convert(event.start);
    event.duration = end - event.start;
    const offset = mod(event.start - phrase.start, span);
    const accent = offset < .001 ? 1.08 : groupStarts(meter).includes(offset) ? 1 : .87;
    event.velocity = clamp(event.velocity * accent, .05, 1);
  }
  for (const bar of phrase.bars) bar.start = convert(bar.start);
  phrase.length = phrase.bars.length * span;
}

/** Make the groupings audible even with the melody muted. Positions are in the generator grid. */
export function meterDrums(add: Add, meter: Exclude<Meter, '4/4'>, beat: number, energy: number, colour: number): void {
  const pulse = meter === '3/4' ? [0, .5, 1, 1.5, 2, 3]
    : meter === '6/8' ? [0, .5, 1, 2, 2.5, 3] : [0, .5, 1, 1.5, 2, 2.5, 3];
  const accents = meter === '3/4' ? [0, 2, 4] : meter === '6/8' ? [0, 3] : [0, 2, 4];
  const strength = .42 + energy * .32;
  pulse.forEach((position, i) => {
    const head = accents.includes(i);
    if (head || energy > .32) add('percussion', colour, beat + position, .11, strength * (head ? .8 : .44), meter + ' subdivision');
    if (!head) return;
    const kick = i === 0 || (meter === '7/8' && i === 2);
    add('percussion', kick ? 36 : meter === '3/4' ? 37 : 38, beat + position, .14,
      strength * (i === 0 ? 1 : .78), meter + ' group accent');
  });
}
