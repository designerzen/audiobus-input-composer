import type { NoteEvent } from './types.js';
import type { RealisedChord } from './harmony.js';
import type { Add } from './parts.js';
import { fold } from './parts.js';
import { random } from './theory.js';

/** Optional roles occupy different registers/rhythms; answering notes yield to the lead. */
export function addLayers(add: Add, chord: RealisedChord, voicing: readonly number[], beat: number, energy: number, bar: number, variation: number, events: readonly NoteEvent[], seed: string, breath: boolean): void {
  // Two quiet inner voices support the harmony without doubling a second full chord stack.
  for (const pitch of new Set([voicing[0], voicing.at(-1)!].map(p => fold(p, 48, 71)))) add('pad', pitch, beat, 3.8, .19 + energy * .13, 'Warm sustained inner voices; leaves space above for the lead');
  const pitches = chord.pitches.map(p => fold(p, 60, 79)).sort((a, b) => a - b);
  const offsets = energy > .65 ? [.5, 1, 1.5, 2.5, 3, 3.5] : [.5, 1.5, 2.5, 3.5];
  for (let i = 0; i < offsets.length; i++) {
    const position = (i + bar + variation) % pitches.length;
    add('arp', pitches[position], beat + offsets[i], .22, .25 + energy * .14, 'Chord arpeggio interlocks between metrical anchors');
  }
  const rng = random(`${seed}:answer:${bar}:${variation}`);
  const lead = events.filter(e => e.part === 'melody' && e.start < beat + 4 && e.start + e.duration > beat);
  // Echo the direction of the last two lead notes in the space the singer left.
  if (breath && lead.length >= 2 && lead.every(e => e.start + e.duration <= beat + 3)) {
    const direction = Math.sign(lead.at(-1)!.pitch - lead.at(-2)!.pitch);
    const tones = [...new Set(pitches.map(p => fold(p, 67, 86)))].sort((a, b) => a - b);
    const first = direction < 0 ? 1 : 0;
    for (const i of [0, 1]) {
      add('answer', tones[first + i * direction], beat + 3.08 + .42 * i, .28,
        .39 + energy * .1 - .05 * i, 'Echo the lead contour on two chord tones in its final beat of rest');
    }
    return;
  }
  for (const offset of [1.5, 2.5, 3.5]) {
    const onset = beat + offset;
    if (lead.some(e => e.start < onset + .3 && e.start + e.duration > onset - .08)) continue;
    const pitch = pitches[Math.floor(rng() * pitches.length)];
    add('answer', fold(pitch, 67, 86), onset, .28, .34 + energy * .1, 'Answer in a lead rest; yields when the melody is sounding');
  }
}
