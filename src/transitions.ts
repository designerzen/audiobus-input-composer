import type { ActiveTransition, Cadence, EmotionFamily, Genre, NoteEvent, Part, ResolvedMode, TransitionStyle } from './types.js';
import { clamp, mod, random, SCALES, voiceLead } from './theory.js';
import type { GenreProfile } from './genres.js';
import { realiseChord, type ChordStep, type RealisedChord } from './harmony.js';
import { compVoicing, fold, nearestWithPc, type Add, type Grid } from './parts.js';

export const CONCLUSION_TYPES = ['button', 'plagal-tag', 'arp-cascade', 'sus-resolve', 'ritard-echo', 'walk-home'] as const;
export type ConclusionType = typeof CONCLUSION_TYPES[number];

export const BRIDGE_TYPES = ['turnaround', 'bass-walk', 'anacrusis', 'drum-fill', 'stop-time', 'riser', 'anticipation', 'pedal-swell'] as const;
export type BridgeType = typeof BRIDGE_TYPES[number];

export const TRANSITION_LABELS: Record<ActiveTransition, string> = {
  turnaround: 'Turnaround',
  'bass-walk': 'Bass walk',
  anacrusis: 'Pickup',
  'drum-fill': 'Drum fill',
  'stop-time': 'Stop-time',
  riser: 'Riser',
  anticipation: 'Push',
  'pedal-swell': 'Pedal swell',
  button: 'Button end',
  'plagal-tag': 'Plagal tag',
  'arp-cascade': 'Arp cascade',
  'sus-resolve': 'Sus resolve',
  'ritard-echo': 'Ritard echo',
  'walk-home': 'Walk home',
};

export interface TransitionSelectionContext {
  genreId: Genre;
  genre: GenreProfile;
  emotion: EmotionFamily;
  energy: number;
  intensity: number;
  dynamics: number;
  bar: number;
  lastBar: number;
  phraseIndex: number;
  cadence: Cadence;
  final: boolean;
  resolving: boolean;
  modulating: boolean;
  isReturn: boolean;
  sameNextChord: boolean;
  hasDrums: boolean;
  style?: TransitionStyle;
  seed: string;
}

const ELECTRONIC_GENRES = new Set<Genre>(['house', 'techno', 'trap', 'dnb', 'synthwave', 'garage', 'chiptune', 'trance', 'idm']);
const GROOVE_GENRES = new Set<Genre>(['funk', 'jazz', 'bossa', 'boom-bap', 'afrobeat', 'latin', 'reggae', 'garage', 'neo-soul', 'disco', 'dub', 'reggaeton', 'amapiano']);
const CLASSICAL_GENRES = new Set<Genre>(['galant', 'waltz', 'minimal', 'ambient']);
const CLAVE_GENRES = new Set<Genre>(['bossa', 'latin', 'afrobeat', 'reggae']);

/** Pick a concluding gesture for a final / resolving bar so it never degenerates into a lifeless static block. */
export function selectConclusion(ctx: TransitionSelectionContext): ConclusionType {
  const rng = random(`${ctx.seed}:conclude:${ctx.phraseIndex}:${ctx.bar}:${ctx.genreId}`);
  const weights: Record<ConclusionType, number> = {
    button: 1,
    'plagal-tag': 1,
    'arp-cascade': 1,
    'sus-resolve': 1,
    'ritard-echo': 1,
    'walk-home': 1,
  };

  if (ctx.genreId === 'ambient' || ctx.genreId === 'minimal') {
    weights['arp-cascade'] += 3;
    weights['sus-resolve'] += 3;
    weights['ritard-echo'] += 2.5;
    weights.button *= .2;
  } else if (CLASSICAL_GENRES.has(ctx.genreId)) {
    weights['arp-cascade'] += 3;
    weights['sus-resolve'] += 2.5;
    weights['plagal-tag'] += 2;
    weights['walk-home'] += 1.5;
    weights.button *= .4;
  } else if (ELECTRONIC_GENRES.has(ctx.genreId)) {
    weights.button += 3;
    weights['arp-cascade'] += 2.5;
    weights['sus-resolve'] += 1.5;
    weights['ritard-echo'] += .8;
  } else if (GROOVE_GENRES.has(ctx.genreId)) {
    weights['walk-home'] += 3;
    weights.button += 2.5;
    weights['ritard-echo'] += 1.5;
    weights['plagal-tag'] += 1.5;
  } else {
    // Pop, rock
    weights['plagal-tag'] += 2.5;
    weights.button += 2.5;
    weights['sus-resolve'] += 2;
    weights['arp-cascade'] += 1.5;
  }

  if (ctx.energy >= .68) { weights.button += 2.2; weights['arp-cascade'] += 1; weights['ritard-echo'] *= .35; }
  else if (ctx.energy <= .32) { weights['ritard-echo'] += 2.8; weights['sus-resolve'] += 1.8; weights.button *= .3; }

  if (ctx.emotion === 'sadness' || ctx.emotion === 'trust') { weights['plagal-tag'] += 1.8; weights['ritard-echo'] += 1.5; weights['sus-resolve'] += 1.2; }
  else if (ctx.emotion === 'joy' || ctx.emotion === 'anger') { weights.button += 1.8; weights['plagal-tag'] += 1.2; }
  else if (ctx.emotion === 'surprise' || ctx.emotion === 'anticipation') { weights['arp-cascade'] += 1.8; weights['sus-resolve'] += 1.4; }

  if (ctx.style === 'minimal') { weights['ritard-echo'] += 6; weights['sus-resolve'] += 5; }
  else if (ctx.style === 'dramatic') { weights.button += 6; weights['plagal-tag'] += 4; }
  else if (ctx.style === 'classical') { weights['arp-cascade'] += 5; weights['sus-resolve'] += 5; weights['plagal-tag'] += 4; }
  else if (ctx.style === 'groove') { weights['walk-home'] += 6; weights.button += 4; }
  else if (ctx.style === 'electronic') { weights['arp-cascade'] += 5; weights.button += 5; }

  return pickWeighted(CONCLUSION_TYPES, weights, rng);
}

/** Pick an idiomatic bar-to-bar or phrase-to-phrase bridge. */
export function selectBridge(ctx: TransitionSelectionContext): BridgeType | undefined {
  const isPhraseEnd = ctx.bar === ctx.lastBar;
  const isMidpoint = ctx.bar === 3;
  const isApproach = ctx.bar === ctx.lastBar - 1;
  const rng = random(`${ctx.seed}:bridge:${ctx.phraseIndex}:${ctx.bar}:${ctx.genreId}`);

  // Non-final phrase boundary ALWAYS receives a musical bridge into the next phrase.
  if (isPhraseEnd) {
    const weights: Record<BridgeType, number> = {
      turnaround: ctx.genre.cadence === 'functional' ? 3.2 : 1.8,
      'bass-walk': 1.8,
      anacrusis: 1.8,
      'drum-fill': ctx.hasDrums ? 2.4 : 0,
      'stop-time': ctx.energy >= .4 ? 2.0 : .4,
      riser: ctx.energy >= .35 ? 1.6 : .3,
      anticipation: ctx.genre.hold ? .2 : 1.6,
      'pedal-swell': ctx.energy <= .55 || ctx.genre.hold ? 2.4 : .5,
    };

    if (ctx.modulating) {
      weights.turnaround += 2.5;
      weights.riser += 1.5;
      weights['stop-time'] += 1.2;
      weights.anacrusis += 1.4;
    }
    if (ELECTRONIC_GENRES.has(ctx.genreId)) {
      weights.riser += 3.5;
      weights['stop-time'] += 2.2;
      weights['drum-fill'] += ctx.hasDrums ? 2.2 : 0;
      weights.turnaround *= .6;
    } else if (GROOVE_GENRES.has(ctx.genreId)) {
      weights.turnaround += 2.5;
      weights['bass-walk'] += 2.4;
      weights.anticipation += 2.0;
      weights['stop-time'] += 1.4;
    } else if (CLASSICAL_GENRES.has(ctx.genreId)) {
      weights['pedal-swell'] += 3.5;
      weights.anacrusis += 2.6;
      weights.turnaround += 2.0;
      weights['stop-time'] *= .15;
      weights.riser *= .2;
    }

    if (ctx.genre.hold) {
      weights['pedal-swell'] += 3.5;
      weights.anacrusis += 1.5;
      weights['stop-time'] = 0;
      weights.anticipation = 0;
      weights.riser = 0;
    }

    applyStyleBias(weights, ctx.style, ctx.hasDrums);
    return pickWeighted(BRIDGE_TYPES, weights, rng);
  }

  // Mid-phrase hinge (bar 3 -> bar 4): give most phrases a clear connective transition.
  if (isMidpoint) {
    if (ctx.style === 'minimal' && rng() > .45) return undefined;
    const weights: Record<BridgeType, number> = {
      turnaround: ctx.genre.cadence === 'functional' ? 1.5 : .6,
      'bass-walk': ctx.genreId === 'jazz' ? 0 : 2.6,
      anacrusis: 2.2,
      'drum-fill': ctx.hasDrums && ctx.energy >= .3 ? 2.6 : 0,
      'stop-time': ctx.energy >= .65 && !ctx.genre.hold ? 1.4 : 0,
      riser: ELECTRONIC_GENRES.has(ctx.genreId) && ctx.energy >= .45 ? 2.2 : .3,
      anticipation: ctx.genre.hold || ctx.genreId === 'galant' ? 0 : 1.8,
      'pedal-swell': ctx.genre.hold || ctx.energy <= .38 ? 2.8 : .5,
    };
    applyStyleBias(weights, ctx.style, ctx.hasDrums);
    return pickWeighted(BRIDGE_TYPES, weights, rng);
  }

  // Cadential approach (bar 6 -> bar 7): lead naturally into the phrase ending.
  if (isApproach) {
    const chance = ctx.style === 'minimal' ? .35 : ctx.style === 'dramatic' ? .95 : .65 + ctx.dynamics * .25;
    if (rng() > chance) return undefined;
    const weights: Record<BridgeType, number> = {
      turnaround: 0,
      'bass-walk': ctx.genreId === 'jazz' ? 0 : 2.6,
      anacrusis: 2.4,
      'drum-fill': ctx.hasDrums && ctx.energy >= .35 ? 2.4 : 0,
      'stop-time': 0,
      riser: ELECTRONIC_GENRES.has(ctx.genreId) && ctx.energy >= .5 ? 2.4 : .4,
      anticipation: ctx.genre.hold || ctx.genreId === 'galant' ? 0 : 1.5,
      'pedal-swell': ctx.genre.hold || ctx.energy <= .35 ? 2.5 : .4,
    };
    applyStyleBias(weights, ctx.style, ctx.hasDrums);
    return pickWeighted(BRIDGE_TYPES, weights, rng);
  }

  // Interior bars (0, 1, 2, 4, 5): lighter bar-to-bar connective tissue on chord changes.
  // Keep returning sections' literal opening bars (0, 1, 4, 5) uncluttered so theme repetition stays clear.
  if (ctx.isReturn && ctx.bar % 4 < 2) return undefined;
  if (ctx.sameNextChord && ctx.dynamics < .4 && ctx.style !== 'dramatic') return undefined;
  const interiorChance = ctx.style === 'minimal' ? .12 : ctx.style === 'dramatic' ? .55 : .24 + ctx.dynamics * .35;
  if (rng() > interiorChance) return undefined;

  const weights: Record<BridgeType, number> = {
    turnaround: 0,
    'bass-walk': ctx.genreId === 'jazz' ? 0 : 3.2,
    anacrusis: ctx.bar === 2 ? 2.0 : 0,
    'drum-fill': ctx.hasDrums && ctx.energy >= .5 && ctx.bar % 2 === 1 ? 1.8 : 0,
    'stop-time': 0,
    riser: 0,
    anticipation: !ctx.genre.hold && ctx.genreId !== 'galant' && !ctx.sameNextChord ? 2.2 : 0,
    'pedal-swell': ctx.genre.hold ? 2.5 : .3,
  };
  applyStyleBias(weights, ctx.style, ctx.hasDrums);
  const total = BRIDGE_TYPES.reduce((s, k) => s + Math.max(0, weights[k]), 0);
  if (total <= 0) return undefined;
  return pickWeighted(BRIDGE_TYPES, weights, rng);
}

function applyStyleBias(weights: Record<BridgeType, number>, style: TransitionStyle | undefined, hasDrums: boolean): void {
  if (!style || style === 'auto') return;
  if (style === 'minimal') {
    weights['pedal-swell'] += 5;
    weights.anacrusis += 2;
    weights['stop-time'] *= .1;
    weights.riser *= .2;
  } else if (style === 'groove') {
    weights['bass-walk'] += 4;
    weights.anticipation += 4;
    weights.turnaround += 3;
    if (hasDrums) weights['drum-fill'] += 2;
  } else if (style === 'dramatic') {
    weights['stop-time'] += 4.5;
    weights.riser += 4;
    if (hasDrums) weights['drum-fill'] += 4;
    weights.turnaround += 2;
  } else if (style === 'classical') {
    weights.anacrusis += 4.5;
    weights.turnaround += 4;
    weights['pedal-swell'] += 3.5;
    weights['stop-time'] *= .1;
    weights.riser *= .1;
  } else if (style === 'electronic') {
    weights.riser += 5;
    weights['stop-time'] += 3.5;
    if (hasDrums) weights['drum-fill'] += 3;
  }
}

function pickWeighted<T extends string>(items: readonly T[], weights: Record<T, number>, rng: () => number): T {
  const total = items.reduce((sum, key) => sum + Math.max(0, weights[key]), 0);
  if (total <= 0) return items[0];
  let pick = rng() * total;
  for (const key of items) {
    pick -= Math.max(0, weights[key]);
    if (pick <= 0) return key;
  }
  return items[items.length - 1];
}

/** Trim or remove events of `part` overlapping `cutAt` (including multi-bar held chords) so new transition notes never overlap. */
export function trimPartTail(events: NoteEvent[], part: Part, barStart: number, cutAt: number): void {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.part !== part) continue;
    // A swung anticipation can land only a few ticks after a stab. Drop that grace
    // attack if there isn't room for a minimum gate and a release before the push.
    if (e.start >= cutAt - .04 && e.start < barStart + 4 + 1e-9) {
      events.splice(i, 1);
    } else if (e.start < cutAt - 1e-9 && e.start + e.duration > cutAt - .02) {
      e.duration = Math.max(.02, cutAt - e.start - .02);
    }
  }
}

export interface DrumFillOptions {
  add: Add;
  beat: number;
  grid: Grid;
  energy: number;
  swing: number;
  genreId: Genre;
  seedKey: string;
  intensity: 'light' | 'medium' | 'full';
  /** Optional start beat within the bar (default 3 for light, 2.5 for medium, 2 for full). */
  fromOffset?: number;
}

type FillShape = 'tom-cascade' | 'snare-roll' | 'syncopated-break' | 'clave-break' | 'hat-lift';

/** Idiomatic multi-shape drum fills: tom cascades, snare builds, syncopated kick-snare breaks, clave breaks, hat lifts. */
export function addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey, intensity, fromOffset }: DrumFillOptions): void {
  const rng = random(seedKey);
  const base = clamp(.36 + energy * .34, .2, .95);
  const shape: FillShape = CLAVE_GENRES.has(genreId)
    ? (rng() < .65 ? 'clave-break' : 'tom-cascade')
    : intensity === 'light'
      ? (rng() < .55 ? 'hat-lift' : 'syncopated-break')
      : ELECTRONIC_GENRES.has(genreId)
        ? (rng() < .5 ? 'snare-roll' : rng() < .75 ? 'syncopated-break' : 'tom-cascade')
        : (['tom-cascade', 'snare-roll', 'syncopated-break'] as const)[Math.floor(rng() * 3)];

  const startOff = fromOffset ?? (intensity === 'light' ? 3 : intensity === 'medium' ? 2.5 : 2);
  const capDur = (onset: number, desired: number, limit = 3.96) => Math.max(.02, Math.min(desired, beat + limit - onset));

  switch (shape) {
    case 'tom-cascade': {
      // Descending high -> mid -> low tom cascade across 4–6 hits.
      const toms = intensity === 'full' ? [48, 48, 47, 45, 45, 43] : [48, 47, 45, 43];
      const step = (4 - startOff) / toms.length;
      for (let i = 0; i < toms.length; i++) {
        const onset = beat + startOff + i * step;
        const vel = clamp(base * (.74 + .32 * (i / Math.max(1, toms.length - 1))), .15, 1);
        add('percussion', toms[i], onset, capDur(onset, Math.min(.14, step * .72)), vel, 'Descending tom cascade bridges into the next bar');
      }
      break;
    }
    case 'snare-roll': {
      // Accelerating 8th -> 16th snare buildup into the downbeat.
      const offsets = intensity === 'full'
        ? [2, 2.5, 3, 3.25, 3.5, 3.75]
        : intensity === 'medium'
          ? [2.5, 3, 3.25, 3.5, 3.75]
          : [3, 3.5, 3.75];
      const filtered = offsets.filter(o => o >= startOff - 1e-6);
      for (let i = 0; i < filtered.length; i++) {
        const o = filtered[i];
        const onset = beat + o;
        const nextO = filtered[i + 1] ?? 4;
        const vel = clamp(base * (.55 + .5 * (i / Math.max(1, filtered.length - 1))), .15, 1);
        add('percussion', 38, onset, capDur(onset, Math.min(.11, (nextO - o) * .7)), vel, 'Accelerating snare roll builds into the next bar');
      }
      break;
    }
    case 'syncopated-break': {
      // Funky kick-snare interplay with an open hi-hat lift on the final eighth.
      const hits: [number, number, number][] = intensity === 'light'
        ? [[3, 38, .8], [3.5 + swing * .5, 46, .75]]
        : [[2.5, 36, .85], [3, 38, .92], [3.25, 38, .55], [3.5, 36, .85], [3.75, 46, .85]];
      for (const [o, note, mult] of hits) {
        if (o < startOff - 1e-6 || o >= 3.96) continue;
        const onset = beat + o;
        add('percussion', note, onset, capDur(onset, note === 46 ? .18 : .11), clamp(base * mult, .15, 1), 'Syncopated drum break turns the phrase around');
      }
      break;
    }
    case 'clave-break': {
      // Rim-click & shaker rhythmic turnaround.
      const step = 4 / grid.slots;
      const fromSlot = Math.max(0, Math.floor(startOff / step));
      for (let s = fromSlot; s < grid.slots; s++) {
        const rel = s - fromSlot;
        const onset = beat + s * step;
        if (rel % 2 === 0 || s === grid.slots - 1) {
          add('percussion', 37, onset, capDur(onset, Math.min(.1, step * .7)), clamp(base * (.68 + .25 * (rel / Math.max(1, grid.slots - fromSlot))), .15, 1), 'Rim-click clave turnaround bridges the bar');
        } else {
          add('percussion', 70, onset, capDur(onset, Math.min(.08, step * .6)), clamp(base * .52, .12, .9), 'Shaker pickup connects the groove');
        }
      }
      break;
    }
    case 'hat-lift': {
      const onset1 = beat + 3;
      const onset2 = beat + 3.5 + swing * .5;
      add('percussion', 42, onset1, capDur(onset1, .09), clamp(base * .62, .15, .9), 'Closed hi-hat ticks into the turnaround');
      if (onset2 < beat + 3.95) {
        add('percussion', 46, onset2, capDur(onset2, .22), clamp(base * .82, .2, 1), 'Open hi-hat lift pulls into the next downbeat');
      }
      break;
    }
  }
}

/** Smooth melodic pitch step toward `targetPc`, respecting range [58, 90] and maxLeap <= 12. */
function stepToward(previous: number, targetPc: number, root: number, mode: ResolvedMode, biasStep = 0): number {
  const scale = SCALES[mode];
  const target = nearestWithPc(targetPc, previous, 58, 90);
  // Find nearest scale pitch between previous and target (or neighbouring scale tone).
  let best = previous, bestScore = Infinity;
  for (let p = Math.max(58, previous - 7); p <= Math.min(90, previous + 7); p++) {
    if (!scale.includes(mod(p - root, 12))) continue;
    const distToTarget = Math.abs(p - target);
    const distFromPrev = Math.abs(p - previous);
    if (distFromPrev > 7) continue;
    const score = distToTarget + distFromPrev * .35 + (biasStep && Math.sign(p - previous) === biasStep ? -.5 : 0);
    if (score < bestScore) { bestScore = score; best = p; }
  }
  return best;
}

/** Add a 2- or 3-note melodic pickup (anacrusis) on beats 3.0–3.5 leading into the next chord. */
function addMelodicAnacrusis(
  add: Add,
  events: NoteEvent[],
  beat: number,
  lastMelody: number,
  nextChord: RealisedChord,
  root: number,
  mode: ResolvedMode,
  energy: number,
  swing: number,
  phraseMin: number,
  phraseMax: number,
  notesCount: 2 | 3 = 2,
): number {
  const startOff = notesCount === 3 ? 2.5 : 3;
  trimPartTail(events, 'melody', beat, beat + startOff);
  const targetPc = nextChord.rootPc;
  const offsets = notesCount === 3
    ? [2.5 + swing, 3, 3.5 + swing]
    : [3, 3.5 + swing];
  // Re-anchor to the actual last surviving melody note after trimming, so leaps never exceed an octave.
  let prev = lastMelody;
  let lastSurvivingStart = -1;
  for (const e of events) {
    if (e.part === 'melody' && e.start >= lastSurvivingStart) { lastSurvivingStart = e.start; prev = e.pitch; }
  }
  let lo = Math.max(58, phraseMax - 22);
  let hi = Math.min(90, phraseMin + 22);
  if (lo > hi) { lo = 58; hi = 90; }

  for (let i = 0; i < offsets.length; i++) {
    const o = offsets[i];
    if (o >= 3.94) break;
    const nextO = offsets[i + 1] ?? 3.96;
    const target = nearestWithPc(targetPc, prev, lo, hi);
    let pitch: number;
    if (i === offsets.length - 1) {
      // Final pickup note sits one scale step above or below the next chord's root (leading-tone pull).
      const dir = target >= prev ? 1 : -1;
      pitch = stepToward(target - dir * 2, targetPc, root, mode, dir);
      if (mod(pitch, 12) === targetPc) pitch = clamp(stepToward(prev, mod(targetPc - 1, 12), root, mode), lo, hi);
    } else {
      pitch = stepToward(prev, targetPc, root, mode);
    }
    pitch = fold(pitch, lo, hi);
    while (pitch - prev > 12 && pitch - 12 >= 58) pitch -= 12;
    while (prev - pitch > 12 && pitch + 12 <= 90) pitch += 12;
    if (Math.abs(pitch - prev) > 12) pitch = prev;
    const dur = Math.max(.03, Math.min((nextO - o) * .88, 3.96 - o));
    const vel = clamp(.48 + energy * .22 + i * .06, .2, .95);
    add('melody', pitch, beat + o, dur, vel, 'Melodic pickup (anacrusis) bridges across the bar line');
    prev = pitch;
  }
  return prev;
}

/** Add a stepwise/chromatic bass walk from `currentBass` into `nextBass` across beats 2.5–3.5 (or 2–3.5). */
function addBassWalk(
  add: Add,
  events: NoteEvent[],
  beat: number,
  chord: RealisedChord,
  nextChord: RealisedChord,
  root: number,
  mode: ResolvedMode,
  energy: number,
  swing: number,
  startOff = 2.5,
): void {
  trimPartTail(events, 'bass', beat, beat + startOff);
  const startPitch = fold(chord.bass, 28, 55);
  const destPitch = nearestWithPc(mod(nextChord.bass, 12), startPitch, 28, 55);
  const dir = destPitch >= startPitch ? 1 : -1;
  const scale = SCALES[mode];
  const vel = clamp(.56 + energy * .22, .25, .95);

  // Build 2 or 3 walking notes leading smoothly into destPitch without landing on it early.
  const offsets = startOff <= 2.01 ? [2, 3, 3.5 + swing] : [2.5 + swing, 3, 3.5 + swing];
  const validOffsets = offsets.filter(o => o < 3.94);
  let cursor = startPitch;
  for (let i = 0; i < validOffsets.length; i++) {
    const o = validOffsets[i];
    const nextO = validOffsets[i + 1] ?? 3.96;
    let pitch: number;
    if (i === validOffsets.length - 1) {
      // Leading-tone chromatic approach right below or above the destination root.
      pitch = fold(destPitch - dir, 28, 55);
    } else {
      // Scale step moving toward destination.
      let candidate = cursor + dir * 2;
      for (let d = 1; d <= 3; d++) {
        const probe = cursor + dir * d;
        if (scale.includes(mod(probe - root, 12)) && probe !== destPitch) { candidate = probe; break; }
      }
      pitch = fold(candidate, 28, 55);
    }
    const dur = Math.max(.03, Math.min((nextO - o) * .88, 3.96 - o));
    add('bass', pitch, beat + o, dur, clamp(vel * (.88 + i * .05), .2, 1), i === validOffsets.length - 1 ? 'Chromatic bass walk leads into the next root' : 'Scalar bass walk bridges between bars');
    cursor = pitch;
  }
}

/** Build a turnaround dominant seventh chord pointing at `nextChord`. */
function turnaroundChord(nextChord: RealisedChord, previousVoicing: readonly number[]): { voicing: number[]; bass: number; chord: RealisedChord } {
  const domRootPc = mod(nextChord.rootPc + 7, 12);
  const base = 60 + domRootPc;
  const pitches = [base, base + 4, base + 7, base + 10];
  const voicing = voiceLead(pitches, previousVoicing);
  const bass = nearestWithPc(domRootPc, 40, 28, 55);
  const chord: RealisedChord = { pitches, pcs: new Set(pitches.map(p => mod(p, 12))), rootPc: domRootPc, bass, symbol: '', roman: 'V7' };
  return { voicing, bass, chord };
}

/** Build a sus4 voicing from a realised tonic chord (replaces the 3rd with a perfect 4th). */
function sus4Voicing(chord: RealisedChord, previousVoicing: readonly number[]): number[] {
  const base = 60 + chord.rootPc;
  return voiceLead([base, base + 5, base + 7], previousVoicing);
}

export interface ConclusionRenderContext {
  kind: ConclusionType;
  add: Add;
  chord: RealisedChord;
  voicing: readonly number[];
  compNotes: readonly number[];
  beat: number;
  root: number;
  mode: ResolvedMode;
  energy: number;
  intensity: number;
  swing: number;
  genreId: Genre;
  genre: GenreProfile;
  grid: Grid;
  hasDrums: boolean;
  hasMelody: boolean;
  tonicPitch: number;
  previousMelody: number;
  phraseMin: number;
  phraseMax: number;
  seedKey: string;
}

/**
 * Renders a truly conclusive final bar (bar 7 of a final phrase or `resolve` cue) across all four parts.
 * Guarantees:
 * - Melody begins on beat 0 on the tonic AND ends on the tonic pitch class (`mod(last.pitch, 12) === root`)
 * - Strong beats (beat 0 and beat 2) stay strictly within `chord.pcs`
 * - Zero overlaps on any `channel:pitch` address, all events finish within `[beat, beat + 4]`
 */
export function renderConclusion(c: ConclusionRenderContext): number {
  const { add, chord, voicing, compNotes, beat, root, mode, energy, genreId, genre, hasDrums, hasMelody, tonicPitch } = c;
  const bassPitch = fold(chord.bass, 28, 55);
  const bassVel = clamp(.62 + energy * .2, .25, .95);
  const harmVel = clamp(.36 + energy * .16, .18, .85);
  const melVel = clamp(.56 + energy * .2 + c.intensity * .08, .25, .96);
  let lo = Math.max(58, c.phraseMax - 22);
  let hi = Math.min(90, c.phraseMin + 22);
  if (lo > hi) { lo = 58; hi = 90; }
  let lastMel = tonicPitch;

  const chordToneNear = (ref: number, interval: number) => {
    const pc = mod(chord.rootPc + interval, 12);
    if (!chord.pcs.has(pc)) return ref;
    const p = nearestWithPc(pc, ref, lo, hi);
    return Math.abs(p - ref) <= 12 ? p : ref;
  };

  switch (c.kind) {
    case 'button': {
      // Crisp rhythmic closing button: arrival on beat 0 -> brief lift/turnaround -> punchy final tonic stinger on beat 3!
      add('bass', bassPitch, beat, 1.8, bassVel, 'Tonic arrival sets up the closing button');
      add('bass', fold(bassPitch + 7, 28, 55), beat + 2.5, .42, bassVel * .85, 'Dominant pickup kicks the final button');
      add('bass', bassPitch, beat + 3, .85, clamp(bassVel * 1.08, .25, 1), 'Final tonic bass button concludes the piece');

      for (const p of compNotes) add('harmony', p, beat, 1.8, harmVel, 'Opening arrival of the closing button');
      const dom = turnaroundChord(chord, voicing);
      const domComp = compVoicing(genre.voicing, dom.voicing, dom.chord);
      for (const p of domComp) add('harmony', p, beat + 2.5, .4, harmVel * .88, 'Brief dominant push into the final button');
      for (const p of compNotes) add('harmony', p, beat + 3, .85, clamp(harmVel * 1.12, .2, .95), 'Resolved tonic button chord concludes the piece');

      if (hasMelody) {
        add('melody', tonicPitch, beat, 1.75, melVel, 'Cadential tonic arrival before the closing button', 0);
        const fifth = chordToneNear(tonicPitch, 7);
        if (fifth !== tonicPitch) {
          add('melody', fifth, beat + 2.5, .42, melVel * .88, 'Dominant-fifth pickup into the closing button', 4);
        }
        add('melody', tonicPitch, beat + 3, .88, clamp(melVel * 1.08, .25, 1), 'Final tonic melody button seals the conclusion', 0);
        lastMel = tonicPitch;
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.6 + energy * .25, .25, 1), 'Downbeat kick anchors the closing bar');
        add('percussion', 49, beat, .35, clamp(.45 + energy * .22, .2, .9), 'Cymbal accent marks the arrival');
        add('percussion', 38, beat + 2.5, .12, clamp(.52 + energy * .22, .2, .95), 'Snare pickup drives the closing button');
        add('percussion', 36, beat + 3, .16, clamp(.68 + energy * .25, .3, 1), 'Final kick button concludes the rhythm');
        add('percussion', 49, beat + 3, .75, clamp(.58 + energy * .25, .25, 1), 'Final crash cymbal seals the ending');
      }
      break;
    }

    case 'plagal-tag': {
      // Warm IV -> I ("Amen") split-bar conclusion: beats 0-1.85 IV over tonic melody common tone, beats 2-3.85 resolved I.
      const subdomStep: ChordStep = { degree: 3, quality: c.genre.harmony === 'emotion' && mode === 'major' && c.intensity > .75 ? 'minor' : undefined };
      const ivChord = realiseChord(subdomStep, root, mode, 0);
      const ivVoicing = voiceLead(ivChord.pitches, voicing);
      const ivComp = compVoicing(genre.voicing, ivVoicing, ivChord);
      const ivBass = nearestWithPc(ivChord.rootPc, bassPitch, 28, 55);

      add('bass', ivBass, beat, 1.85, bassVel * .95, 'Plagal subdominant prepares the final tonic');
      add('bass', bassPitch, beat + 2, 1.9, bassVel, 'Plagal bass resolution (IV → I) concludes the phrase');

      for (const p of ivComp) add('harmony', p, beat, 1.85, harmVel * .96, 'Plagal IV chord colours the closing bar');
      for (const p of compNotes) add('harmony', p, beat + 2, 1.9, harmVel, 'Resolved tonic harmony completes the plagal tag');

      if (hasMelody) {
        // Tonic pitch is a common tone of BOTH IV (its 5th) and I (its root)!
        add('melody', tonicPitch, beat, 1.8, melVel * .95, 'Sustained tonic common tone suspends over the plagal IV', 0);
        add('melody', tonicPitch, beat + 2, 1.85, melVel, 'Warm tonic re-articulation settles the plagal conclusion', 0);
        lastMel = tonicPitch;
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.52 + energy * .2, .2, .9), 'Plagal downbeat kick');
        if (energy > .45) add('percussion', 38, beat + 1.75, .1, clamp(.38 + energy * .18, .15, .8), 'Soft snare brush leads into the tonic resolution');
        add('percussion', 36, beat + 2, .16, clamp(.58 + energy * .22, .25, .95), 'Final tonic kick lands with the plagal resolution');
        add('percussion', 51, beat + 2, .5, clamp(.42 + energy * .2, .2, .85), 'Ride shimmer blooms on the final tonic');
      }
      break;
    }

    case 'arp-cascade': {
      // Rolling arpeggiated bloom across the closing tonic chord.
      add('bass', bassPitch, beat, 1.85, bassVel, 'Root bass anchors the closing arpeggio');
      add('bass', fold(bassPitch + 12, 28, 55), beat + 2, 1.85, bassVel * .78, 'Octave bass resonance completes the cascade');

      const sorted = [...compNotes].sort((a, b) => a - b);
      const extended = [...sorted, ...sorted.slice(0, 2).map(p => fold(p + 12, 48, 84))];
      const seq = c.intensity > .55 && mode === 'minor' ? [...extended].reverse() : extended;
      const stepDur = .45;
      const usedPitches = new Map<number, number>();
      for (let i = 0; i < Math.min(6, seq.length); i++) {
        const p = seq[i];
        const onset = beat + i * stepDur;
        // Ensure no pitch overlaps itself in the cascade.
        const prevEnd = usedPitches.get(p);
        if (prevEnd !== undefined && prevEnd > onset - .02) continue;
        const dur = Math.min(3.85 - i * stepDur, 2.2);
        add('harmony', p, onset, dur, clamp(harmVel * (.85 + i * .04), .15, .9), 'Cascading chord arpeggio unfolds the final resolution');
        usedPitches.set(p, onset + dur);
      }

      if (hasMelody) {
        const third = chordToneNear(tonicPitch, mod(chord.pitches[1] - chord.pitches[0], 12));
        const fifthRaw = chordToneNear(third, 7);
        const fifth = Math.abs(fifthRaw - tonicPitch) <= 12 ? fifthRaw : third;
        add('melody', tonicPitch, beat, .9, melVel, 'Opening tonic anchors the closing cascade', 0);
        add('melody', third, beat + 1, .45, melVel * .86, 'Chord third echoes through the closing figure');
        add('melody', fifth, beat + 1.5, .45, melVel * .82, 'Chord fifth crests before settling home');
        add('melody', tonicPitch, beat + 2, 1.85, melVel * .96, 'Final tonic settles gracefully after the cascade', 0);
        lastMel = tonicPitch;
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.5 + energy * .2, .2, .9), 'Downbeat kick opens the closing cascade');
        add('percussion', 51, beat, .4, clamp(.4 + energy * .18, .15, .8), 'Ride cymbal shimmers over the arpeggio');
        add('percussion', 51, beat + 2, .6, clamp(.35 + energy * .16, .15, .75), 'Final ride bell marks the tonic settlement');
      }
      break;
    }

    case 'sus-resolve': {
      // Lush sus4 -> 3 delayed harmonic resolution on beats 0 -> 2.
      const sus = sus4Voicing(chord, voicing);
      const susComp = compVoicing(genre.voicing, sus, chord);

      add('bass', bassPitch, beat, 1.88, bassVel, 'Tonic pedal grounds the suspended fourth');
      add('bass', bassPitch, beat + 2, 1.88, clamp(bassVel * .9, .2, .95), 'Warm tonic bass re-anchors the 4–3 resolution');
      for (const p of susComp) add('harmony', p, beat, 1.88, harmVel * 1.02, 'Suspended fourth holds gentle cadential tension');
      for (const p of compNotes) add('harmony', p, beat + 2, 1.88, harmVel * .95, 'Suspension resolves 4 → 3 into pure tonic harmony');

      if (hasMelody) {
        const fourth = fold(nearestWithPc(mod(chord.rootPc + 5, 12), tonicPitch, lo, hi), lo, hi);
        add('melody', tonicPitch, beat, 1.4, melVel, 'Tonic arrival sustains across the suspension', 0);
        if (Math.abs(fourth - tonicPitch) <= 7) {
          add('melody', fourth, beat + 1.5, .44, melVel * .84, 'Suspended fourth leans into the final resolution');
        }
        add('melody', tonicPitch, beat + 2, 1.85, melVel * .94, 'Resolved tonic rests cleanly after the suspension', 0);
        lastMel = tonicPitch;
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.52 + energy * .2, .2, .9), 'Downbeat kick marks the suspension');
        add('percussion', 51, beat + 2, .55, clamp(.4 + energy * .18, .18, .85), 'Soft cymbal bloom accompanies the 4–3 resolution');
      }
      break;
    }

    case 'ritard-echo': {
      // Decelerating three-step fading echo (beat 0 -> beat 1.5 -> beat 3.0) creating a natural ritardando feel.
      const taps: [number, number, number][] = [[0, 1.35, 1.0], [1.5, 1.35, .68], [3.0, .92, .42]];
      for (const [off, dur, scale] of taps) {
        add('bass', bassPitch, beat + off, dur, clamp(bassVel * scale, .12, 1), off === 0 ? 'Tonic bass arrival opens the fading echo' : 'Softening bass echo decelerates to rest');
        for (const p of compNotes) {
          add('harmony', p, beat + off, dur, clamp(harmVel * scale, .1, .9), off === 0 ? 'Tonic harmony opens the ritardando echo' : 'Decelerating chord echo settles the ending');
        }
        if (hasMelody) {
          add('melody', tonicPitch, beat + off, dur, clamp(melVel * scale, .15, 1), off === 0 ? 'Cadential tonic opens the closing echo' : 'Final fading tonic echo closes the phrase', 0);
        }
      }
      lastMel = tonicPitch;
      if (hasDrums) {
        add('percussion', 51, beat, .3, clamp(.38 + energy * .18, .15, .75), 'Opening ride whisper');
        add('percussion', 51, beat + 1.5, .3, clamp(.25 + energy * .12, .1, .55), 'Fading ride echo');
      }
      break;
    }

    case 'walk-home': {
      // Stepwise bass & inner-voice closing tag (jazz/bossa/funk/galant).
      const thirdBass = nearestWithPc(mod(chord.rootPc + (chord.pcs.has(mod(chord.rootPc + 3, 12)) ? 3 : 4), 12), bassPitch, 28, 55);
      const fifthBass = nearestWithPc(mod(chord.rootPc + 7, 12), bassPitch, 28, 55);
      add('bass', bassPitch, beat, .9, bassVel, 'Tonic arrival opens the closing walk');
      add('bass', thirdBass, beat + 1, .45, bassVel * .86, 'Bass steps through the chord third');
      add('bass', fifthBass, beat + 1.5, .45, bassVel * .9, 'Bass fifth pivots home');
      add('bass', bassPitch, beat + 2, 1.85, bassVel * 1.02, 'Tonic bass lands firmly to close the phrase');

      for (const p of compNotes) add('harmony', p, beat, 1.35, harmVel, 'Opening tonic chord');
      // Warm final re-attack on beat 2 with subtle colour lift.
      for (const p of compNotes) add('harmony', p, beat + 2, 1.85, harmVel * .92, 'Warm settled tonic voicing concludes the walk');

      if (hasMelody) {
        const third = chordToneNear(tonicPitch, mod(chord.pitches[1] - chord.pitches[0], 12));
        add('melody', tonicPitch, beat, 1.4, melVel, 'Tonic arrival anchors the closing bar', 0);
        if (third !== tonicPitch) {
          add('melody', third, beat + 1.5, .42, melVel * .84, 'Gentle chord-tone grace step before final rest');
        }
        add('melody', tonicPitch, beat + 2, 1.85, melVel * .95, 'Settled tonic completes the closing walk', 0);
        lastMel = tonicPitch;
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.54 + energy * .2, .2, .9), 'Downbeat kick anchors the closing walk');
        add('percussion', CLAVE_GENRES.has(genreId) ? 37 : 38, beat + 1.5, .1, clamp(.4 + energy * .18, .15, .8), 'Soft pickup brush into the final beat');
        add('percussion', 36, beat + 2, .16, clamp(.56 + energy * .2, .25, .95), 'Final kick settles with the bass');
        add('percussion', 51, beat + 2, .55, clamp(.42 + energy * .18, .2, .85), 'Closing ride tap seals the cadence');
      }
      break;
    }
  }

  return lastMel;
}

export interface PhraseBridgeRenderContext {
  kind: BridgeType;
  add: Add;
  events: NoteEvent[];
  chord: RealisedChord;
  nextChord: RealisedChord;
  voicing: readonly number[];
  compNotes: readonly number[];
  beat: number;
  root: number;
  mode: ResolvedMode;
  energy: number;
  intensity: number;
  swing: number;
  genreId: Genre;
  genre: GenreProfile;
  grid: Grid;
  overhang: number;
  hasDrums: boolean;
  hasMelody: boolean;
  arrivalPitch: number;
  phraseMin: number;
  phraseMax: number;
  seedKey: string;
}

/**
 * Renders bar 7 of a non-final phrase as an active musical bridge into the next phrase
 * (turnaround, stop-time break, riser, anticipation push, drum fill, bass walk, anacrusis, or pedal swell).
 */
export function renderPhraseBridge(c: PhraseBridgeRenderContext): number {
  const { add, events, chord, nextChord, voicing, compNotes, beat, root, mode, energy, swing, genreId, genre, grid, overhang, hasDrums, hasMelody, arrivalPitch } = c;
  const bassPitch = fold(chord.bass, 28, 55);
  const bassVel = clamp(.6 + energy * .2, .25, .95);
  const harmVel = clamp(.34 + energy * .16, .18, .85);
  const melVel = clamp(.54 + energy * .2 + c.intensity * .08, .25, .96);
  let lastMel = arrivalPitch;

  switch (c.kind) {
    case 'turnaround': {
      // Split-bar turnaround: beats 0–1.85 arrival chord, beats 2–3.85 turnaround dominant pointing into next phrase!
      const turn = turnaroundChord(nextChord, voicing);
      const turnComp = compVoicing(genre.voicing, turn.voicing, turn.chord);

      add('bass', bassPitch, beat, 1.85, bassVel, 'Phrase arrival bass before turnaround');
      add('bass', turn.bass, beat + 2, 1.35, bassVel * .95, 'Turnaround dominant bass pivots to the next phrase');
      const approach = fold(turn.bass < nextChord.bass ? nextChord.bass - 1 : nextChord.bass + 1, 28, 55);
      add('bass', approach, beat + 3.5 + swing * .5, Math.max(.04, .44 - swing * .5), bassVel * .86, 'Chromatic turnaround approach into the next phrase');

      for (const p of compNotes) add('harmony', p, beat, 1.85, harmVel, 'Arrival chord opens the turnaround bar');
      for (const p of turnComp) add('harmony', p, beat + 2, 1.85 + overhang, harmVel * .96, 'Turnaround dominant chord leads into the next phrase');

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 2.6, melVel, 'Cadential arrival before turnaround pickup');
        lastMel = addMelodicAnacrusis(add, events, beat, arrivalPitch, nextChord, root, mode, energy, swing, c.phraseMin, c.phraseMax, 2);
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.58 + energy * .22, .25, .95), 'Downbeat kick anchors the turnaround');
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:turn`, intensity: 'medium', fromOffset: 2.5 });
      }
      break;
    }

    case 'stop-time': {
      // Dramatic rhythmic break: punchy hit on beat 0 -> deliberate band silence -> beat 3 pickup launch!
      add('bass', bassPitch, beat, .85, clamp(bassVel * 1.08, .3, 1), 'Stop-time bass stab on the downbeat');
      const lead = fold(nextChord.bass - 1, 28, 55);
      add('bass', lead, beat + 3.5 + swing * .5, Math.max(.04, .44 - swing * .5), bassVel * .92, 'Stop-time bass pickup launches the next phrase');

      for (const p of compNotes) add('harmony', p, beat, .85, clamp(harmVel * 1.15, .25, .95), 'Stop-time chord hit followed by dramatic space');

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 1.2, clamp(melVel * 1.06, .3, 1), 'Stop-time melody accent opens the break');
        lastMel = addMelodicAnacrusis(add, events, beat, arrivalPitch, nextChord, root, mode, energy, swing, c.phraseMin, c.phraseMax, 3);
      }

      if (hasDrums) {
        add('percussion', 36, beat, .16, clamp(.68 + energy * .25, .3, 1), 'Stop-time kick hit');
        add('percussion', 49, beat, .5, clamp(.52 + energy * .22, .25, .9), 'Crash rings into the stop-time silence');
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:stop`, intensity: 'medium', fromOffset: 3 });
      }
      break;
    }

    case 'riser': {
      // Ascending tension sweep: pulsing bass + rising harmonic arpeggio + accelerating snare/hat roll.
      const bassBeats = energy > .55 ? [0, 1, 2, 2.5, 3, 3.5] : [0, 2, 3, 3.5];
      for (let i = 0; i < bassBeats.length; i++) {
        const o = bassBeats[i], nextO = bassBeats[i + 1] ?? 3.96;
        const vel = clamp(bassVel * (.72 + .35 * (i / Math.max(1, bassBeats.length - 1))), .2, 1);
        add('bass', bassPitch, beat + o, Math.max(.04, (nextO - o) * .85), vel, 'Pulsing riser bass builds momentum into the next phrase');
      }

      const sorted = [...compNotes].sort((a, b) => a - b);
      const climb = [...sorted, ...sorted.map(p => fold(p + 12, 48, 88))];
      for (let slot = 0; slot < 8; slot++) {
        const p = climb[slot % climb.length];
        const onset = beat + slot * .5;
        const vel = clamp(harmVel * (.65 + .48 * (slot / 7)), .18, .95);
        add('harmony', p, onset, .42, vel, 'Ascending harmonic riser sweeps into the next phrase');
      }

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 2.4, melVel, 'Sustained arrival anchors the phrase riser');
        lastMel = addMelodicAnacrusis(add, events, beat, arrivalPitch, nextChord, root, mode, energy, swing, c.phraseMin, c.phraseMax, 3);
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.6 + energy * .22, .25, .95), 'Downbeat kick launches the riser');
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:rise`, intensity: 'full', fromOffset: 2 });
      }
      break;
    }

    case 'anticipation': {
      // Syncopated beat-3.5 push: harmony & bass anticipate the next phrase's downbeat early!
      const pushOff = 3.5 + swing * .4;
      const pushDur = Math.max(.04, 3.96 - pushOff);
      const nextVoicing = voiceLead(nextChord.pitches, voicing);
      const nextComp = compVoicing(genre.voicing, nextVoicing, nextChord);
      const nextBass = fold(nextChord.bass, 28, 55);

      add('bass', bassPitch, beat, pushOff - .1, bassVel, 'Phrase bass holds before syncopated push');
      add('bass', nextBass, beat + pushOff, pushDur, clamp(bassVel * 1.04, .25, 1), 'Anticipated bass push launches the next phrase early');

      for (const p of compNotes) add('harmony', p, beat, pushOff - .12, harmVel, 'Harmony sustains before syncopated push');
      for (const p of nextComp) add('harmony', p, beat + pushOff, pushDur, clamp(harmVel * 1.08, .2, .95), 'Syncopated harmonic anticipation pulls into the next phrase');

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 2.8, melVel, 'Phrase arrival leads into syncopated push');
        lastMel = addMelodicAnacrusis(add, events, beat, arrivalPitch, nextChord, root, mode, energy, swing, c.phraseMin, c.phraseMax, 2);
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.56 + energy * .22, .25, .95), 'Downbeat kick');
        add('percussion', 36, beat + pushOff, Math.min(.12, pushDur), clamp(.58 + energy * .22, .25, .95), 'Anticipated kick accent on the push');
        add('percussion', 46, beat + pushOff, Math.min(.18, pushDur), clamp(.46 + energy * .2, .2, .9), 'Open hi-hat lifts the syncopated push');
      }
      break;
    }

    case 'drum-fill': {
      // Active rhythm section with a full multi-pattern drum fill leading into the next phrase.
      add('bass', bassPitch, beat, 2.35, bassVel, 'Phrase bass anchors the drum-fill bar');
      addBassWalk(add, events, beat, chord, nextChord, root, mode, energy, swing, 2.5);

      for (const p of compNotes) add('harmony', p, beat, 1.85, harmVel, 'Sustained harmony clears space for the drum fill');
      for (const p of compNotes) add('harmony', p, beat + 2, 1.75 + overhang, harmVel * .84, 'Gentle second-half harmony supports the turnaround fill');

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 3.2, melVel, 'Phrase arrival lets the drum fill speak');
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.6 + energy * .22, .25, .95), 'Downbeat kick sets up the phrase fill');
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:fill`, intensity: 'full', fromOffset: 2 });
      }
      break;
    }

    case 'bass-walk': {
      add('bass', bassPitch, beat, 1.85, bassVel, 'Arrival bass sets up the connecting walk');
      addBassWalk(add, events, beat, chord, nextChord, root, mode, energy, swing, 2);

      for (const p of compNotes) add('harmony', p, beat, 1.85, harmVel, 'Arrival harmony');
      for (const p of compNotes) add('harmony', p, beat + 2, 1.85 + overhang, harmVel * .88, 'Connecting harmony over the walking bass');

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 2.8, melVel, 'Sustained arrival over walking bass bridge');
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.55 + energy * .2, .2, .9), 'Downbeat kick');
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:bw`, intensity: 'light', fromOffset: 3 });
      }
      break;
    }

    case 'anacrusis': {
      add('bass', bassPitch, beat, 2.85, bassVel, 'Phrase bass holds through the vocal breath');
      const approach = fold(bassPitch < nextChord.bass ? nextChord.bass - 1 : nextChord.bass + 1, 28, 55);
      add('bass', approach, beat + 3.5 + swing * .5, Math.max(.04, .44 - swing * .5), bassVel * .82, 'Pickup bass joins the melodic anacrusis');

      for (const p of compNotes) add('harmony', p, beat, 3.6 + overhang, harmVel, 'Warm harmony underpins the melodic pickup');

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 2.35, melVel, 'Phrase arrival breathes before the pickup');
        lastMel = addMelodicAnacrusis(add, events, beat, arrivalPitch, nextChord, root, mode, energy, swing, c.phraseMin, c.phraseMax, 3);
      }

      if (hasDrums) {
        add('percussion', 36, beat, .14, clamp(.52 + energy * .2, .2, .9), 'Downbeat kick');
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:ana`, intensity: 'light', fromOffset: 3 });
      }
      break;
    }

    case 'pedal-swell': {
      // Sustained pedal with inner-voice suspension/passing glide and gentle swell (ambient/minimal/galant/sadness).
      const sus = sus4Voicing(chord, voicing);
      const susComp = compVoicing(genre.voicing, sus, chord);

      add('bass', bassPitch, beat, 3.8 + overhang, bassVel * .92, 'Sustained pedal bass glides into the next phrase');
      for (const p of compNotes) add('harmony', p, beat, 1.88, harmVel * .88, 'Opening harmony settles on the pedal');
      for (const p of susComp) add('harmony', p, beat + 2, 1.88 + overhang, clamp(harmVel * 1.06, .18, .92), 'Inner-voice suspension swells gently across the phrase boundary');

      if (hasMelody) {
        add('melody', arrivalPitch, beat, 3.4, melVel * .94, 'Sustained arrival floats above the pedal swell');
      }

      if (hasDrums) {
        add('percussion', 51, beat, .4, clamp(.38 + energy * .18, .15, .75), 'Soft ride cymbal colours the pedal swell');
      }
      break;
    }
  }

  return lastMel;
}

export interface InteriorBridgeContext {
  kind: BridgeType;
  add: Add;
  events: NoteEvent[];
  chord: RealisedChord;
  nextChord: RealisedChord;
  voicing: readonly number[];
  compNotes: readonly number[];
  beat: number;
  root: number;
  mode: ResolvedMode;
  energy: number;
  swing: number;
  genreId: Genre;
  genre: GenreProfile;
  grid: Grid;
  hasDrums: boolean;
  hasMelody: boolean;
  lastMelody: number;
  phraseMin: number;
  phraseMax: number;
  seedKey: string;
}

/**
 * Enhances an interior bar (bars 0–6) with a clean, non-overlapping bar-to-bar bridge
 * without disturbing its downbeat or beat-2 strong-beat chord tones.
 */
export function applyInteriorBridge(c: InteriorBridgeContext): number {
  const { add, events, chord, nextChord, voicing, compNotes, beat, root, mode, energy, swing, genreId, genre, grid, hasDrums, hasMelody } = c;
  let lastMel = c.lastMelody;

  switch (c.kind) {
    case 'bass-walk':
      addBassWalk(add, events, beat, chord, nextChord, root, mode, energy, swing, 2.5);
      break;

    case 'anacrusis':
      if (hasMelody) {
        lastMel = addMelodicAnacrusis(add, events, beat, lastMel, nextChord, root, mode, energy, swing, c.phraseMin, c.phraseMax, 2);
      }
      break;

    case 'drum-fill':
      if (hasDrums) {
        trimPartTail(events, 'percussion', beat, beat + 2.5);
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:intfill`, intensity: energy > .65 ? 'medium' : 'light', fromOffset: energy > .65 ? 2.5 : 3 });
      }
      break;

    case 'anticipation': {
      const pushOff = 3.5 + swing * .4;
      const pushDur = Math.max(.04, 3.96 - pushOff);
      const nextVoicing = voiceLead(nextChord.pitches, voicing);
      const nextComp = compVoicing(genre.voicing, nextVoicing, nextChord);
      const nextBass = fold(nextChord.bass, 28, 55);
      const harmVel = clamp(.35 + energy * .16, .18, .9);
      const bassVel = clamp(.6 + energy * .2, .25, .95);

      trimPartTail(events, 'harmony', beat, beat + pushOff);
      for (const p of nextComp) add('harmony', p, beat + pushOff, pushDur, clamp(harmVel * 1.06, .2, .95), 'Syncopated anticipation pushes the next bar’s chord early');
      if (genreId !== 'jazz') {
        trimPartTail(events, 'bass', beat, beat + pushOff);
        add('bass', nextBass, beat + pushOff, pushDur, bassVel, 'Syncopated bass push anticipates the next bar');
      }
      break;
    }

    case 'turnaround': {
      // Mid-phrase split-bar turnaround on beats 2.5–3.85 pointing toward bar 4.
      const turn = turnaroundChord(nextChord, voicing);
      const turnComp = compVoicing(genre.voicing, turn.voicing, turn.chord);
      const harmVel = clamp(.35 + energy * .16, .18, .9);
      const bassVel = clamp(.58 + energy * .2, .25, .95);

      trimPartTail(events, 'harmony', beat, beat + 2.5);
      for (const p of turnComp) add('harmony', p, beat + 2.5, 1.38, harmVel * .95, 'Mid-phrase turnaround chord pivots into the answering half');
      if (genreId !== 'jazz') {
        trimPartTail(events, 'bass', beat, beat + 2.5);
        add('bass', turn.bass, beat + 2.5, 1.38, bassVel * .92, 'Turnaround bass bridges into the answering half');
      }
      break;
    }

    case 'stop-time': {
      // Crisp beat 3–3.75 drop-out & pickup into bar 4.
      trimPartTail(events, 'harmony', beat, beat + 2.5);
      if (genreId !== 'jazz') trimPartTail(events, 'bass', beat, beat + 2.5);
      if (hasDrums) {
        trimPartTail(events, 'percussion', beat, beat + 2.5);
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:intstop`, intensity: 'medium', fromOffset: 3 });
      }
      if (hasMelody) {
        lastMel = addMelodicAnacrusis(add, events, beat, lastMel, nextChord, root, mode, energy, swing, c.phraseMin, c.phraseMax, 2);
      }
      break;
    }

    case 'riser': {
      const sorted = [...compNotes].sort((a, b) => a - b);
      const harmVel = clamp(.34 + energy * .16, .18, .9);
      trimPartTail(events, 'harmony', beat, beat + 2.5);
      for (let i = 0; i < 3; i++) {
        const p = sorted[i % sorted.length] + (i >= sorted.length ? 12 : 0);
        add('harmony', fold(p, 48, 86), beat + 2.5 + i * .5, .42, clamp(harmVel * (.82 + i * .12), .2, .95), 'Rising arpeggio swells into the next bar');
      }
      if (hasDrums) {
        trimPartTail(events, 'percussion', beat, beat + 2.5);
        addDrumFill({ add, beat, grid, energy, swing, genreId, seedKey: `${c.seedKey}:intrise`, intensity: 'medium', fromOffset: 2.5 });
      }
      break;
    }

    case 'pedal-swell': {
      const sus = sus4Voicing(chord, voicing);
      const susComp = compVoicing(genre.voicing, sus, chord);
      const harmVel = clamp(.34 + energy * .16, .18, .9);
      trimPartTail(events, 'harmony', beat, beat + 2.5);
      for (const p of susComp) add('harmony', p, beat + 2.5, 1.4, clamp(harmVel * 1.04, .18, .9), 'Gentle inner-voice swell glides into the next bar');
      break;
    }
  }

  return lastMel;
}
