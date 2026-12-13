import { CYCLE_PARTS, CYCLE_TRANSFORMS, type CyclePart, type CycleRule, type LiveCycles } from './types.js';
import { euclidean, random } from './theory.js';

export const KIT = { bd: 36, sd: 38, rim: 37, cp: 39, hh: 42, oh: 46, lt: 45, ht: 50, ride: 51, crash: 49 };
interface Hit { value: string; start: number; end: number }
export interface CycleEvent extends Hit {
  id: string;
  partStart: number;
  partEnd: number;
  attack: boolean;
}

interface Cell {
  weight: number;
  cost: number; // Worst case including all rests, before allocating events
  resolution: number; // Inverse duration of the shortest possible slot
  play: (cycle: number, start: number, span: number, emit: (hit: Hit) => void, rng: () => number) => void;
}

function group(cells: Cell[], kind: 'sequence' | 'stack' | 'alternate'): Cell {
  const total = cells.reduce((n, cell) => n + cell.weight, 0);
  const costs = cells.map(cell => cell.cost);
  return {
    weight: 1,
    cost: kind === 'alternate' ? Math.max(...costs) : costs.reduce((a, b) => a + b),
    resolution: Math.max(...cells.map(c => c.resolution * (kind === 'sequence' ? total / c.weight : 1))),
    play(cycle, start, span, emit, rng) {
      if (kind === 'alternate') {
        cells[cycle % cells.length].play(Math.floor(cycle / cells.length), start, span, emit, rng);
        return;
      }
      let cursor = 0;
      for (const cell of cells) {
        if (kind === 'stack') cell.play(cycle, start, span, emit, rng);
        else {
          cell.play(cycle, start + span * cursor / total, span * cell.weight / total, emit, rng);
          cursor += cell.weight;
        }
      }
    },
  };
}

function parse(part: CyclePart, source: string, mask: boolean): Cell {
  let i = 0;
  const fail = (message: string): never => { throw new RangeError(message + ' at character ' + (i + 1)); };
  const spaces = () => { while (/\s/.test(source[i] ?? '')) i++; };
  const number = (min: number, max: number) => {
    const digits = /^\d+/.exec(source.slice(i))?.[0];
    if (!digits || +digits < min || +digits > max) return fail('Expected ' + min + '–' + max);
    i += digits.length;
    return +digits;
  };

  function read(close: string, depth: number): Cell {
    if (depth > 5) fail('At most five nested groups');
    const layers: Cell[] = [];
    let cells: Cell[] = [];
    while (true) {
      spaces();
      const ch = source[i] ?? '';
      if (ch === close || ch === ',') {
        if (!cells.length) fail('Expected a pattern');
        layers.push(group(cells, close === '>' ? 'alternate' : 'sequence'));
        if (ch === close) {
          if (close) i++;
          return layers.length === 1 ? layers[0] : group(layers, 'stack');
        }
        if (part !== 'percussion' || mask || close === '>') fail('Only drum sequences can be stacked');
        i++;
        cells = [];
        continue;
      }
      let cell: Cell;
      if (ch === '[' || ch === '<') {
        i++;
        cell = read(ch === '[' ? ']' : '>', depth + 1);
      } else {
        const value = /^(?:[a-z]+|\d+|~)/.exec(source.slice(i))?.[0] ?? '';
        const valid = mask ? value === 'x' : part === 'percussion' ? Object.hasOwn(KIT, value) : /^[0-6]$/.test(value);
        if (value !== '~' && !valid) fail(mask ? 'Use x or ~' : part === 'percussion' ? 'Expected a drum or ~' : 'Use 0–6 or ~');
        i += value.length;
        cell = { weight: 1, cost: 1, resolution: 1, play(_, start, span, emit) {
          if (value !== '~') emit({ value, start, end: start + span });
        } };
      }

      if (source[i] === '*' || source[i] === '(') {
        let slots: number[];
        if (source[i++] === '*') slots = Array(number(1, 32)).fill(1);
        else {
          const hits = number(0, 32);
          if (source[i++] !== ',') fail('Expected a comma');
          const steps = number(1, 32);
          let rotation = 0;
          if (source[i] === ',') { i++; rotation = number(0, 32); }
          if (source[i++] !== ')') fail('Expected )');
          slots = euclidean(hits, steps, rotation);
        }
        const child = cell;
        cell = { weight: 1, cost: slots.length * child.cost, resolution: slots.length * child.resolution,
          play(cycle, start, span, emit, rng) {
            slots.forEach((hit, n) => {
              if (hit) child.play(cycle, start + span * n / slots.length, span / slots.length, emit, rng);
            });
          } };
      }
      if (source[i] === '?') {
        i++;
        const child = cell;
        cell = { ...child, play(cycle, start, span, emit, rng) {
          child.play(cycle, start, span, hit => { if (rng() < .5) emit(hit); }, rng);
        } };
      }
      if (source[i] === '@') {
        if (close === '>') fail('Weight a slot inside a sequence');
        i++;
        cell.weight = number(1, 16);
      }
      let copies = 1;
      if (source[i] === '!') { i++; copies = number(1, 16); }
      for (let n = 0; n < copies; n++) cells.push(cell);
      if (i < source.length && !/[\s,\]>]/.test(source[i])) fail('Expected a space or closing bracket');
    }
  }
  return read('', 0);
}

/** Compile once, then query half-open windows within a zero-based score bar. */
export function compileCycle(part: CyclePart, rule: CycleRule) {
  if (!CYCLE_PARTS.includes(part) || !rule || typeof rule.source !== 'string' || rule.source.length > 192 ||
      Object.keys(rule).some(key => !['source', 'mode', 'every', 'transform'].includes(key))) {
    throw new RangeError('Expected a pattern of up to 192 characters');
  }
  const { source, mode = 'replace', transform, every = 4 } = rule;
  if (!['mask', 'replace'].includes(mode) || ![1, 2, 4, 8].includes(every) ||
      (transform !== undefined && !CYCLE_TRANSFORMS.includes(transform))) throw new RangeError('Invalid cycle settings');
  const tree = parse(part, source, mode === 'mask');
  const ratchet = transform === 'ply' || transform === 'chunk';
  const scale = transform === 'fast' || ratchet ? 2 : 1;
  if (mode === 'mask' && ratchet) throw new RangeError('Use Double to repeat a mask');
  if (tree.cost * scale > 64 || tree.resolution * scale > 64.000001) throw new RangeError('Use at most 64 slots per bar');
  return (cycle: number, seed = '', from = 0, to = 1): CycleEvent[] => {
    if (!Number.isSafeInteger(cycle) || cycle < 0 || !(0 <= from && from <= to && to <= 1)) throw new RangeError('Invalid cycle window');
    const hits: Hit[] = [];
    const rng = random(seed + ':live:' + part + ':' + cycle);
    const change = cycle % every === every - 1 ? transform : undefined;
    const thin = random(seed + ':thin:' + part + ':' + cycle);
    const quarter = Math.floor(cycle / every) % 4;
    tree.play(cycle, 0, 1, hit => {
      const { value, start, end } = hit;
      if (change === 'reverse') hits.push({ value, start: 1 - end, end: 1 - start });
      else if (change === 'fast') {
        for (const shift of [0, .5]) hits.push({ value, start: shift + start / 2, end: shift + end / 2 });
      } else if (change === 'ply' || (change === 'chunk' && Math.floor(start * 4 + 1e-10) === quarter)) {
        const mid = (start + end) / 2;
        hits.push({ value, start, end: mid }, { value, start: mid, end });
      } else if (change !== 'thin' || start === 0 || thin() < .5) hits.push(hit);
    }, rng);
    // Resolve floating-point noise at shared cell edges before intersecting windows.
    const edge = (n: number) => Math.round(n * 1e12) / 1e12;
    const seen = new Set<string>();
    const result: CycleEvent[] = [];
    for (const hit of hits) {
      const start = edge(hit.start), end = edge(hit.end);
      const id = [part, cycle, hit.value, start].join(':');
      if (seen.has(id) || start >= edge(to) || end <= edge(from) || edge(from) === edge(to)) continue;
      seen.add(id);
      result.push({ id, value: hit.value, start, end, partStart: Math.max(start, from), partEnd: Math.min(end, to), attack: start >= edge(from) });
    }
    return result.sort((a, b) => a.start - b.start);
  };
}

export function copyCycles(input?: LiveCycles): LiveCycles | undefined {
  if (input === undefined) return;
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RangeError('Invalid live patterns');
  const result: LiveCycles = {};
  for (const key of Object.keys(input) as CyclePart[]) {
    const rule = input[key]!;
    compileCycle(key, rule);
    result[key] = { ...rule };
  }
  return Object.keys(result).length ? result : undefined;
}
