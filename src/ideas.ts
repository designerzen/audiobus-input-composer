import type { IdeaNote, Meter, Phrase, ResolvedMode } from './types.js';
import { beatsPerBar, isStrongBeat, patternOffset } from './meter.js';
import { clamp, degreePitch, mod, nearestDegree } from './theory.js';
import { fold, nearestWithPc } from './parts.js';

function degreeOf(pitch: number, phrase: Phrase): number {
  const degree = nearestDegree(mod(pitch - phrase.root, 12), phrase.mode);
  const octave = Math.round((pitch - degreePitch(degree, phrase.root, phrase.mode)) / 12);
  return degree + 7 * octave;
}

export function copyIdea(notes: readonly IdeaNote[]): IdeaNote[] {
  if (!Array.isArray(notes) || !notes.length || notes.length > 32) throw new RangeError('Expected 1–32 notes in a bar');
  let previous = -1;
  return Array.from(notes, n => {
    if (!n || !Number.isFinite(n.at) || n.at < 0 || n.at >= 1 || n.at <= previous ||
        !Number.isFinite(n.length) || n.length <= 0 || n.length > 1 ||
        !Number.isInteger(n.degree) || Math.abs(n.degree) > 49 ||
        !Number.isFinite(n.velocity) || n.velocity <= 0 || n.velocity > 1) throw new RangeError('Invalid pinned note');
    previous = n.at;
    return { at: n.at, length: n.length, degree: n.degree, velocity: n.velocity };
  });
}

/** Capture the notated lead, including displaced notes and pickups. No audio is recorded. */
export function captureBar(phrase: Phrase, bar: number): IdeaNote[] {
  const plan = phrase.bars[bar];
  if (!plan) throw new RangeError('Choose a bar in the displayed phrase');
  const span = beatsPerBar(phrase.options.meter);
  const melody = phrase.events.filter(e => e.part === 'melody' && e.start >= plan.start && e.start < plan.start + span);
  if (!melody.length) throw new RangeError('No melody in this bar. Choose a bar with lead notes.');
  const round = (v: number) => Math.round(v * 100000) / 100000;
  return copyIdea(melody.map(e => ({
    at: round((e.start - plan.start) / span), length: round(Math.min(1, e.duration / span)),
    degree: degreeOf(e.pitch, phrase), velocity: round(e.velocity),
  })));
}

/** The upper note of each sixteenth-note slot leads. Keep the player's rests between attacks. */
export function recordAttack(line: IdeaNote[], phrase: Phrase, offset: number, pitch: number, velocity: number): void {
  const steps = beatsPerBar(phrase.options.meter) * 4;
  const at = clamp(Math.round(offset * 4), 0, steps - 1) / steps;
  const degree = degreeOf(pitch, phrase);
  const old = line.findIndex(n => n.at === at);
  const note = { at, degree, length: 1.7 / steps, velocity: velocity / 127 };
  if (old < 0) line.push(note);
  else if (line[old].degree <= degree) line[old] = note;
  line.sort((a, b) => a.at - b.at);
}

/** Read a saved bar into the generator grid. The normal renderer supplies timing, tuning and dynamics. */
export function quote(line: readonly IdeaNote[], meter: Meter | undefined, root: number, mode: ResolvedMode,
  chord: ReadonlySet<number>, previous: number, invert: boolean) {
  const span = beatsPerBar(meter);
  return line.map((note, i) => {
    const degree = invert ? 2 * line[0].degree - note.degree : note.degree;
    const position = note.at * span;
    let pitch = fold(degreePitch(degree, root, mode), 58, 90);
    if (i === 0 || isStrongBeat(position, meter)) {
      const target = pitch;
      pitch = [...chord].map(pc => nearestWithPc(pc, target, 58, 90))
        .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0];
    }
    while (pitch - previous > 12) pitch -= 12;
    while (previous - pitch > 12) pitch += 12;
    previous = pitch;
    const space = (line[i + 1]?.at ?? 1) - note.at;
    const offset = patternOffset(position, meter);
    const end = patternOffset(position + Math.min(space * .96, note.length) * span, meter);
    return { offset, duration: end - offset, degree: mod(degree, 7), pitch, velocity: note.velocity };
  });
}
