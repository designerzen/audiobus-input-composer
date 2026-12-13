export const FAMILIES = ['joy', 'trust', 'fear', 'surprise', 'sadness', 'disgust', 'anger', 'anticipation'] as const;
export type EmotionFamily = typeof FAMILIES[number];
export const ALGORITHMS = [
  'motif', 'markov', 'life', 'evolution', 'grammar', 'euclidean', 'torus',
  'phase', 'mirror', 'additive', 'sieve', 'thue-morse', 'logistic',
] as const;
export type Algorithm = typeof ALGORITHMS[number];
export const MODES = ['auto', 'major', 'minor', 'dorian', 'mixolydian', 'lydian', 'phrygian', 'harmonic-minor', 'locrian'] as const;
export type Mode = typeof MODES[number];
export type ResolvedMode = Exclude<Mode, 'auto'>;
export const PARTS = ['melody', 'bass', 'harmony', 'percussion', 'pad', 'arp', 'answer'] as const;
export type Part = typeof PARTS[number];
export const PART_CHANNELS: Readonly<Record<Part, number>> = { melody: 1, bass: 2, harmony: 3, percussion: 10, pad: 4, arp: 5, answer: 6 };
export const SONG_LENGTHS = ['short', 'standard', 'long'] as const;
export type SongLength = typeof SONG_LENGTHS[number];
export const GENRES = [
  'pop', 'house', 'techno', 'boom-bap', 'trap', 'jazz', 'bossa', 'reggae', 'rock', 'galant', 'minimal', 'ambient', 'chiptune',
  'dnb', 'funk', 'afrobeat', 'waltz', 'synthwave', 'latin', 'garage',
  'disco', 'neo-soul', 'reggaeton', 'amapiano', 'dub', 'trance', 'post-rock', 'idm',
] as const;
export type Genre = typeof GENRES[number];
export const GROOVES = ['auto', 'straight', 'swung', 'pocket', 'shuffled', 'halftime', 'doubletime', 'syncopated', 'polyrhythm', 'human'] as const;
export type GroovePreset = typeof GROOVES[number];
export const TUNINGS = [
  'equal', 'just', 'pythagorean', 'meantone', 'werckmeister', 'kirnberger', 'baroque', 'verdi',
  'maqam-rast', 'maqam-bayati', 'pelog', 'slendro', 'bohlen-pierce',
] as const;
export type Tuning = typeof TUNINGS[number];
export const GENRE_MIX_MODES = ['blend', 'rhythm-swap', 'harmony-swap', 'alternate', 'split'] as const;
export type GenreMixMode = typeof GENRE_MIX_MODES[number];
export interface GenreMix {
  genre: Genre;
  /** 0–1 influence of the secondary genre (default 0.5). */
  amount?: number;
  /** How the two genres combine (default 'blend'). */
  mode?: GenreMixMode;
}
export const ALGORITHM_COMBINERS = ['pipeline', 'split', 'alternate', 'blend', 'counterpoint'] as const;
export type AlgorithmCombiner = typeof ALGORITHM_COMBINERS[number];
export interface AlgorithmMix {
  secondary: Algorithm;
  mode: AlgorithmCombiner;
  /** 0–1 weight toward the secondary algorithm (default 0.5). */
  weight?: number;
}
export const PERFORMANCE_CUES = ['crescendo', 'breakdown', 'bridge', 'drop', 'key-change', 'resolve', 'fill', 'variation', 'theme'] as const;
export type PerformanceCue = typeof PERFORMANCE_CUES[number];
/** How a bar bridges into the next bar or phrase, or concludes a closing cadence. */
export const BAR_TRANSITIONS = [
  'none',
  'turnaround', 'bass-walk', 'anacrusis', 'drum-fill', 'stop-time', 'riser', 'anticipation', 'pedal-swell',
  'button', 'plagal-tag', 'arp-cascade', 'sus-resolve', 'ritard-echo', 'walk-home',
] as const;
export type BarTransition = typeof BAR_TRANSITIONS[number];
export type ActiveTransition = Exclude<BarTransition, 'none'>;
export const TRANSITION_STYLES = ['auto', 'minimal', 'groove', 'dramatic', 'classical', 'electronic'] as const;
export type TransitionStyle = typeof TRANSITION_STYLES[number];
/**
 * Closed cadences end on the tonic; half and deceptive cadences, and open loops, ask for another phrase.
 * A modulating cadence ends on the dominant of the next phrase's key.
 */
export const CADENCES = ['authentic', 'plagal', 'arrival', 'half', 'deceptive', 'open', 'modulating'] as const;
export type Cadence = typeof CADENCES[number];

export const METERS = ['4/4', '3/4', '6/8', '7/8'] as const;
export type Meter = typeof METERS[number];

/** A monophonic line stored in fractions of one bar, with octave-aware diatonic degrees. */
export interface IdeaNote { at: number; length: number; degree: number; velocity: number }

export const CYCLE_PARTS = ['percussion', 'bass', 'melody'] as const;
export type CyclePart = typeof CYCLE_PARTS[number];
export const CYCLE_TRANSFORMS = ['reverse', 'fast', 'ply', 'chunk', 'thin'] as const;
export interface CycleRule {
  source: string;
  mode?: 'replace' | 'mask';
  transform?: typeof CYCLE_TRANSFORMS[number];
  /** Apply the transform on the last bar of each group. Defaults to four. */
  every?: 1 | 2 | 4 | 8;
}
export type LiveCycles = Partial<Record<CyclePart, CycleRule>>;

export interface ComposerOptions {
  /** One cycle per bar, optional independently for each part. */
  cycles?: LiveCycles;
  /** A saved call for bars 1 and 5 and the Theme cue. */
  pinned?: IdeaNote[];
  /** Quarter notes remain the unit of time in every meter. */
  meter?: Meter;
  /** 0–1. Reuse the hook at the low end, displace and ornament replies at the high end. */
  exploration?: number;
  seed: string;
  emotion: EmotionFamily;
  intensity: number;
  energy: number;
  tempo: number;
  root: number;
  mode: Mode;
  algorithm: Algorithm;
  genre: Genre;
  bars: number;
  swing: number;
  parts: Part[];
  /** Send General MIDI Program Change hints for the genre's instruments. */
  programs: boolean;
  /** Theme as 2–8 scale degrees (0–6), such as one captured from a player; otherwise the seed invents one. */
  motif?: number[];
  /** Microtonal or historical tuning system (defaults to 'equal' when omitted). */
  tuning?: Tuning;
  /** Rhythmic groove override (defaults to 'auto', following the genre). */
  groove?: GroovePreset;
  /** Bar-to-bar dynamic variation and rhythmic evolution, 0–1 (defaults to 0 when omitted). */
  dynamics?: number;
  /** Blend or cross-pollinate with a second genre. */
  genreMix?: GenreMix;
  /** Combine the primary melodic algorithm with a second algorithm. */
  algorithmMix?: AlgorithmMix;
  /** Style for bar-to-bar bridges and phrase endings (defaults to 'auto', following genre and emotion). */
  transitions?: TransitionStyle;
  /** Omitted/loop keeps playing; song follows a finite arrangement and closes its outro. */
  form?: 'loop' | 'song';
  /** Song arrangements contain 48, 80 or 112 bars. */
  songLength?: SongLength;
  /** Seeded surface variation; the underlying theme, key and phrase anchors remain intact. */
  variation?: number;
}

export interface NoteEvent {
  id: string;
  part: Part;
  channel: number;
  pitch: number;
  start: number;
  duration: number;
  velocity: number;
  /** Performance offset from the notated start, in beats; positive is late. The genre's feel. */
  timing?: number;
  /** Microtonal detune offset from 12-TET A440 in cents, present when tuning is not 'equal'. */
  detune?: number;
  degree?: number;
  reason: string;
  motifId: string;
}

export interface BarPlan {
  index: number;
  start: number;
  chord: string;
  roman?: string;
  degree: number;
  pitches: number[];
  function: 'presentation' | 'continuation' | 'half cadence' | 'deceptive cadence' | 'cadence' | 'modulation';
  /** Estimated tension of the chosen bar, 0–1. */
  tension: number;
  /** Tension the emotion and energy asked for. */
  targetTension: number;
  /** Sounding emotion of this bar when stepping along a Plutchik follower path. */
  emotion?: EmotionFamily;
  /** Sounding intensity of this bar when stepping along a Plutchik follower path. */
  intensity?: number;
  /** Bridge or conclusion applied at this bar (turnaround, bass-walk, plagal-tag, button, etc.). */
  transition?: ActiveTransition;
}

export interface Phrase {
  index: number;
  start: number;
  length: number;
  section: string;
  genre: Genre;
  /** Tonic pitch class of this phrase; differs from options.root after a section key lift. */
  root: number;
  options: ComposerOptions;
  mode: ResolvedMode;
  cadence: Cadence;
  closed: boolean;
  /** Active performance cue that shaped this phrase, if any. */
  cue?: PerformanceCue;
  /** Position in the finite song arrangement, when Song mode is active. */
  songPosition?: number;
  bars: BarPlan[];
  events: NoteEvent[];
  /** Channel messages to send before the first note, such as Program Change. */
  setup?: number[][];
}

export interface Score {
  schemaVersion: 1;
  generatorVersion: string;
  options: ComposerOptions;
  length: number;
  phrases: Phrase[];
  events: NoteEvent[];
}

/** sendMidi dispatches immediately, as in audiobus-protocol Peer. */
export interface MidiSink {
  sendMidi(bytes: ArrayLike<number>): void;
}

export interface MidiOutputAdapter {
  /** timestamp is a performance.now() time, passed only to adapters that declare timestamps. */
  send(bytes: readonly number[], timestamp?: number): void;
  label?: string;
  /** The output can schedule messages ahead, as Web MIDI can. */
  timestamps?: boolean;
  /** Cancel messages scheduled ahead but not yet sent. */
  clear?(): void;
}

export interface DispatchRecord {
  beat: number;
  time: number;
  bytes: number[];
  eventId: string;
  /** Scheduled delivery time when the output accepts timestamps. */
  at?: number;
}
