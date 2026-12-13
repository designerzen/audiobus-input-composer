import { compileCycle, KIT, type CycleEvent } from './cycles.js';
import { beatsPerBar, patternOffset, performedOffset } from './meter.js';
import { fold, type Add } from './parts.js';
import { clamp, degreePitch } from './theory.js';
import { CYCLE_PARTS, type ComposerOptions, type CyclePart, type Meter, type NoteEvent, type Part, type ResolvedMode } from './types.js';

type Lines = Partial<Record<CyclePart, CycleEvent[]>>;

export function prepareCycles({ cycles, seed, meter }: ComposerOptions) {
  if (!cycles) return;
  const programs = CYCLE_PARTS.flatMap(part => {
    const rule = cycles[part];
    return rule ? [{ part, mode: rule.mode, query: compileCycle(part, rule) }] : [];
  });
  return (bar: number, beat: number, parts: Part[], quoted: boolean) => {
    const lines: Lines = {}, gates = new Map<Part, CycleEvent[]>();
    for (const { part, mode, query } of programs) {
      if (!parts.includes(part) || (part === 'melody' && quoted)) continue;
      const events = query(bar, seed);
      if (mode === 'mask') gates.set(part, events);
      else lines[part] = events;
    }
    if (!gates.size && !Object.keys(lines).length) return;
    return {
      lines,
      allows(part: Part, onset: number) {
        const gate = gates.get(part);
        if (!gate || onset < beat || onset >= beat + 4) return true;
        const phase = performedOffset(onset - beat, meter) / beatsPerBar(meter);
        return gate.some(e => e.start <= phase + 1e-10 && phase < e.end - 1e-10);
      },
    };
  };
}

export function playCycle(add: Add, events: CycleEvent[], beat: number, meter: Meter | undefined, energy: number,
  bass?: { degree: number; pitch: number; root: number; mode: ResolvedMode }) {
  const span = beatsPerBar(meter);
  const last = new Map<number, NoteEvent>();
  for (const hit of events) {
    const pos = patternOffset(hit.start * span, meter);
    const length = patternOffset((hit.start + (hit.end - hit.start) * .83) * span, meter) - pos;
    const velocity = (.48 + energy * .36) * (hit.start === 0 ? 1 : .86);
    if (bass) {
      const pitch = hit.value === '0' ? bass.pitch : fold(degreePitch(bass.degree + Number(hit.value), bass.root, bass.mode), 32, 49);
      add('bass', pitch, beat + pos, length, velocity, 'Live bass · ' + hit.value);
    } else {
      const pitch = KIT[hit.value as keyof typeof KIT];
      // Independent drum grids can nearly coincide even with a bounded slot count.
      const previous = last.get(pitch);
      const gap = previous ? beat + pos - previous.start : Infinity;
      if (gap < .012) continue;
      const current = add('percussion', pitch, beat + pos, Math.min(length, .15),
        velocity * ([42, 46, 51].includes(pitch) ? .56 : 1), 'Live drums · ' + hit.value);
      if (!current) continue;
      if (previous && gap < .4) {
        previous.duration = Math.min(previous.duration, gap * .85);
        // The shortest structural step can occupy half a quarter in performed meter.
        for (const note of [previous, current]) {
          if (note.timing) note.timing = clamp(note.timing, -gap * .03, gap * .03);
        }
      }
      last.set(pitch, current);
    }
  }
}
