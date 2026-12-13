import { beatsPerBar } from './meter.js';
import { recordAttack } from './ideas.js';
import type { IdeaNote } from './types.js';
import { composePhrase, normalizeOptions, phraseKey, type PhraseKey } from './composer.js';
import { EmotionFollower, plutchikPath, type EmotionPoint, type EmotionStep } from './emotion-follower.js';
import { GENRE_PROFILES } from './genres.js';
import { clamp, mod } from './theory.js';
import { Transport, type TransportOptions } from './transport.js';
import { PERFORMANCE_CUES, type ComposerOptions, type DispatchRecord, type MidiOutputAdapter, type PerformanceCue, type Phrase } from './types.js';
import { GENERATOR_VERSION } from './version.js';
import { songPlan } from './arrangement.js';

export interface NextBarTarget {
  /** 0-based bar index within its phrase (0 when landing on the start of the next phrase). */
  bar: number;
  /** True when the next cueable bar is bar 1 of the next phrase rather than inside the current phrase. */
  nextPhrase: boolean;
  /** Beats remaining until that bar boundary (0 when stopped). */
  beatsUntil: number;
}

export interface SessionHooks {
  onPhrase?: (phrase: Phrase) => void;
  /** The rest of the current phrase was recomposed from fromBeat after a bar-level control change. */
  onRevise?: (phrase: Phrase, fromBeat: number) => void;
  onStop?: (reason: string) => void;
  onEvent?: (record: DispatchRecord) => void;
  onError?: (error: unknown) => void;
}
export interface PerformanceRecord {
  schemaVersion: 1;
  generatorVersion: string;
  phrases: { phrase: Phrase; time: number }[];
  dispatches: DispatchRecord[];
  truncated: boolean;
}

/** Controls that change texture, feel, transitions or tuning but not harmony or form; they take effect at the next bar. */
const BAR_LEVEL = ['energy', 'swing', 'parts', 'groove', 'dynamics', 'tuning', 'transitions', 'variation', 'exploration', 'algorithm', 'algorithmMix', 'pinned', 'cycles'] as const;
const CUT_CUES = new Set<PerformanceCue>(['bridge', 'drop', 'key-change']);
const sameBarLevel = (a: ComposerOptions, b: ComposerOptions) =>
  BAR_LEVEL.every(key => a[key] === b[key] || JSON.stringify(a[key]) === JSON.stringify(b[key]));
const phraseSettings = (options: ComposerOptions) => JSON.stringify(options, (key, value) =>
  BAR_LEVEL.some(control => control === key) ? undefined : value);
const samePhraseLevel = (a: ComposerOptions, b: ComposerOptions) =>
  phraseSettings(a) === phraseSettings(b);

/**
 * Continuous phrase generation. Surface controls, generators and performance cues apply at the next bar;
 * everything else applies atomically at the next eight-bar boundary. A pending change of key or mode
 * recomposes the last bar as the new key's dominant, so the change is prepared rather than abrupt.
 */
export class ComposerSession {
  private target: ComposerOptions;
  private appliedValue: ComposerOptions;
  private finishing = false;
  private index = 0;
  private phrase?: Phrase;
  private readonly calls = new Map<number, IdeaNote[]>();
  private tradingValue = false;
  private tradeDirty = false;
  private queuedSectionValue?: number;
  private repeatValue = false;
  private phraseFinal = false;
  private phraseNext?: PhraseKey;
  private revision = 0;
  private programKey = '';
  private queuedCueValue?: PerformanceCue;
  private launchCue?: PerformanceCue;
  private cutAtBeat?: number;
  private activeCueValue?: PerformanceCue;
  private activeCueFromBar?: number;
  private activeCueStartEnergy?: number;
  private emotionFollower: EmotionFollower;
  private activeEmotionPath: EmotionStep[] = [];
  private readonly clock: () => number;
  private readonly transport: Transport;
  private record: PerformanceRecord = { schemaVersion: 1, generatorVersion: GENERATOR_VERSION, phrases: [], dispatches: [], truncated: false };
  constructor(options: Partial<ComposerOptions>, output: MidiOutputAdapter, private hooks: SessionHooks = {}, transportOptions: Pick<TransportOptions, 'now' | 'maxGapMs' | 'clock' | 'lookaheadMs'> = {}) {
    this.target = normalizeOptions(options); this.appliedValue = normalizeOptions(this.target);
    this.emotionFollower = new EmotionFollower({ emotion: this.appliedValue.emotion, intensity: this.appliedValue.intensity });
    this.clock = transportOptions.now ?? (() => performance.now());
    this.transport = new Transport(output, {
      ...transportOptions,
      onEvent: r => {
        if (this.record.dispatches.length < 100_000) this.record.dispatches.push(r); else this.record.truncated = true;
        this.hooks.onEvent?.(r);
      },
      onStop: reason => { if (reason !== 'ended') this.hooks.onStop?.(reason); },
      onError: error => this.hooks.onError?.(error),
      onTick: beat => this.reviseBar(beat),
      onEnd: () => this.next(),
    });
  }
  get running(): boolean { return this.transport.running; }
  get barBeats(): number { return beatsPerBar(this.appliedValue.meter); }
  get beat(): number { return this.transport.beat; }
  /** True when a host advances the session with advance() instead of the session timing itself. */
  get hosted(): boolean { return this.transport.hosted; }
  get trading(): boolean { return this.tradingValue; }
  get playerTookOver(): boolean {
    return this.trading && this.running && Math.floor(this.beat / this.barBeats) % 4 >= 2 && this.transport.leadResting;
  }
  /** Alternate two bars of listening with two bars of answers. This is performance state only. */
  setTrading(value: boolean): void {
    if (value === this.tradingValue) return;
    this.tradingValue = value;
    this.tradeDirty = this.running;
    this.calls.clear();
    if (!value) this.transport.yieldLeadUntil(0);
  }
  /** Pass input events at the current transport beat. Never forward raw input to the output. */
  receiveMidi(bytes: ArrayLike<number>): void {
    if (!this.trading || !this.running || !this.phrase || (bytes[0] & 0xf0) !== 0x90 || (bytes[0] & 15) === 9) return;
    const pitch = bytes[1], velocity = bytes[2];
    if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127 || !Number.isInteger(velocity) || velocity < 1 || velocity > 127) return;
    const at = this.beat, bar = Math.floor(at / this.barBeats);
    if (bar >= this.phrase.bars.length) return;
    // Leave already dispatched releases intact. A returning player takes the rest of this four-bar exchange.
    this.transport.yieldLeadUntil((bar - bar % 4 + (bar % 4 < 2 ? 2 : 4)) * this.barBeats);
    if (bar % 4 >= 2) return;
    const line = this.calls.get(bar) ?? [];
    recordAttack(line, this.phrase, at - bar * this.barBeats, pitch, velocity);
    this.calls.set(bar, line);
    this.tradeDirty = true;
  }
  /** Host clock: move on by quarter-note beats of the host's transport. Phrases chain without drift. */
  advance(beats: number): void {
    // A host may deliver whole beats and skip the half-beat preparation window.
    if (this.hosted && this.running && Number.isFinite(beats) && beats > 0) {
      const boundary = (Math.floor(this.beat / this.barBeats) + 1) * this.barBeats;
      if (this.beat + beats >= boundary) this.reviseBar(boundary - .25);
    }
    this.transport.advance(beats);
  }
  get applied(): ComposerOptions { return normalizeOptions(this.appliedValue); }
  get options(): ComposerOptions { return normalizeOptions(this.target); }
  get sectionIndex(): number { return this.index; }
  get queuedSection(): number | undefined { return this.queuedSectionValue; }
  get repeating(): boolean { return this.repeatValue; }
  get sections(): { name: string; role: string; bars: number }[] {
    return this.target.form === 'song' ? songPlan(this.target.songLength) : GENRE_PROFILES[this.target.genre].form.map(s => ({ ...s, bars: 8 }));
  }
  /** Launch a chosen section at the next bar; replace future attacks and retain owned releases. */
  requestSection(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.sections.length) throw new RangeError('Unknown song section');
    if (!this.running) { this.start(index); return; }
    this.queuedSectionValue = index;
  }
  repeatSection(value: boolean): void { this.repeatValue = value; }
  get queuedCue(): PerformanceCue | undefined { return this.queuedCueValue ?? this.launchCue; }
  get activeCue(): PerformanceCue | undefined {
    if (this.activeCueValue === 'fill' && this.beat >= ((this.activeCueFromBar ?? 0) + 1) * this.barBeats) return undefined;
    return this.activeCueValue;
  }
  /** Sounding emotion of the current bar (or settled emotion when stopped). */
  get currentEmotion(): EmotionPoint {
    if (this.running && this.phrase) {
      const barIdx = clamp(Math.floor(this.beat / this.barBeats), 0, Math.max(0, this.phrase.bars.length - 1));
      const bar = this.phrase.bars[barIdx];
      if (bar?.emotion !== undefined) return { emotion: bar.emotion, intensity: bar.intensity ?? this.appliedValue.intensity };
    }
    return { emotion: this.appliedValue.emotion, intensity: this.appliedValue.intensity };
  }
  /** Active Plutchik transition steps playing in the current phrase (one bar per step). */
  get emotionPath(): readonly EmotionStep[] { return this.activeEmotionPath.map(s => ({ ...s })); }
  /** Upcoming Plutchik path from the current sounding emotion to the selected target emotion. */
  get plannedEmotionPath(): readonly EmotionStep[] {
    return plutchikPath(this.currentEmotion, { emotion: this.target.emotion, intensity: this.target.intensity });
  }
  get nextBarTarget(): NextBarTarget {
    if (!this.running || !this.phrase) return { bar: 0, nextPhrase: false, beatsUntil: 0 };
    const len = this.cutAtBeat ?? this.phrase.length;
    const ref = Math.max(this.beat, this.transport.horizon);
    const nextBeat = (Math.floor(ref / this.barBeats + 1e-9) + 1) * this.barBeats;
    if (nextBeat >= len - 1e-9) return { bar: 0, nextPhrase: true, beatsUntil: Math.max(0, len - this.beat) };
    return { bar: Math.round(nextBeat / this.barBeats), nextPhrase: false, beatsUntil: Math.max(0, nextBeat - this.beat) };
  }
  /** Which selected changes are still waiting: bar-level controls, phrase-level controls, or a queued performance cue. */
  get pending(): { bar: boolean; phrase: boolean; cue?: PerformanceCue } {
    const base = { bar: this.tradeDirty || !sameBarLevel(this.target, this.appliedValue), phrase: !samePhraseLevel(this.target, this.appliedValue) };
    return this.queuedCue ? { ...base, cue: this.queuedCue } : base;
  }
  get recording(): PerformanceRecord { return structuredClone(this.record); }
  update(options: Partial<ComposerOptions>): ComposerOptions {
    const next = normalizeOptions({ ...this.target, ...options });
    if (next.form !== this.target.form || next.songLength !== this.target.songLength) {
      this.queuedSectionValue = undefined;
      this.repeatValue = false;
    }
    this.target = next;
    return this.options;
  }
  /** Arm or clear a performance cue for the very next bar boundary. */
  cue(kind: PerformanceCue | null): PerformanceCue | undefined {
    if (kind !== null && !PERFORMANCE_CUES.includes(kind)) throw new RangeError('Unknown performance cue');
    if (this.launchCue && kind && CUT_CUES.has(kind)) { this.launchCue = kind; return this.launchCue; }
    this.queuedCueValue = kind ?? undefined;
    return this.queuedCueValue;
  }
  clearCue(): void { this.queuedCueValue = undefined; }
  start(sectionIndex = 0): void {
    if (!Number.isInteger(sectionIndex) || sectionIndex < 0 || sectionIndex >= this.sections.length) throw new RangeError('Unknown song section');
    const initialCue = this.running ? undefined : this.queuedCueValue;
    this.stop(); this.index = sectionIndex; this.finishing = false; this.programKey = '';
    this.queuedCueValue = initialCue;
    this.emotionFollower.reset({ emotion: this.target.emotion, intensity: this.target.intensity });
    this.activeEmotionPath = [];
    this.record = { schemaVersion: 1, generatorVersion: GENERATOR_VERSION, phrases: [], dispatches: [], truncated: false };
    this.begin(false);
  }
  /** Stop after the next closed cadence; an open phrase is followed by one that closes. */
  finish(): void { if (this.running) this.finishing = true; }
  stop(reason = 'stopped'): void {
    this.finishing = true;
    this.clearCueState();
    this.transport.stop(reason);
  }
  private clearCueState(): void {
    this.queuedSectionValue = undefined;
    this.queuedCueValue = undefined; this.launchCue = undefined; this.cutAtBeat = undefined;
    this.activeCueValue = undefined; this.activeCueFromBar = undefined; this.activeCueStartEnergy = undefined;
  }
  /** Internal clock only: play on from the start of a bar of the current phrase. */
  seek(bar: number): void {
    if (!this.phrase) return;
    const to = clamp(Math.floor(bar), 0, Math.max(0, this.phrase.bars.length - 1)) * this.barBeats;
    if (this.cutAtBeat !== undefined && this.launchCue !== undefined) {
      this.cutAtBeat = undefined; this.launchCue = undefined;
      this.transport.seek(to, { events: this.phrase.events, length: this.phrase.length });
      return;
    }
    this.transport.seek(to);
  }
  setOutput(output: MidiOutputAdapter): void { this.finishing = true; this.programKey = ''; this.transport.setOutput(output); }

  private next(): void {
    if (this.finishing && this.phrase?.closed) { this.clearCueState(); this.transport.stop('ended'); this.hooks.onStop?.('finished'); return; }
    if (this.queuedSectionValue !== undefined) { this.index = this.queuedSectionValue; this.queuedSectionValue = undefined; }
    else if (this.target.form !== this.appliedValue.form) this.index = 0;
    else if (this.target.form === 'song' && this.target.songLength !== this.appliedValue.songLength) {
      this.index = Math.min(this.index + 1, this.sections.length - 1);
    }
    else {
      if (this.target.form === 'song' && this.index >= songPlan(this.target.songLength).length - 1 && !this.repeatValue) {
        this.clearCueState(); this.transport.stop('ended'); this.hooks.onStop?.('song-ended'); return;
      }
      if (!this.repeatValue || this.finishing) this.index++;
    }
    this.begin(true);
  }
  private begin(chain: boolean): void {
    this.calls.clear();
    this.tradeDirty = false;
    this.cutAtBeat = undefined;
    const cue = this.launchCue ?? this.queuedCueValue;
    this.launchCue = undefined; this.queuedCueValue = undefined;
    let cueStartEnergy: number | undefined;
    if (cue === 'variation' || cue === 'theme') this.target = normalizeOptions({ ...this.target, variation: cue === 'theme' ? 0 : ((this.target.variation ?? 0) + 1) % 1024 });
    if (cue === 'key-change') {
      this.target = normalizeOptions({ ...this.target, root: mod(this.target.root + 2, 12) });
    } else if (cue === 'drop') {
      this.target = normalizeOptions({ ...this.target, energy: clamp(Math.max(this.target.energy + .18, .78), 0, 1) });
    } else if (cue === 'crescendo') {
      cueStartEnergy = this.target.energy;
      this.target = normalizeOptions({ ...this.target, energy: clamp(Math.max(cueStartEnergy + .3, .8), 0, 1) });
    }
    this.appliedValue = normalizeOptions(this.target);
    if (chain) {
      const targetPoint: EmotionPoint = { emotion: this.appliedValue.emotion, intensity: this.appliedValue.intensity };
      const cur = this.emotionFollower.current;
      if (targetPoint.emotion !== cur.emotion || Math.abs(targetPoint.intensity - cur.intensity) > 1e-6) {
        this.emotionFollower.guideTo(targetPoint);
      }
      this.activeEmotionPath = this.emotionFollower.transitioning ? this.emotionFollower.takeForBars(8) : [];
    } else {
      this.activeEmotionPath = [];
    }
    if (cue === 'bridge' || cue === 'drop') {
      const wantRole = cue === 'bridge' ? 'contrast' : 'return';
      const form = this.appliedValue.form === 'song' ? songPlan(this.appliedValue.songLength) : GENRE_PROFILES[this.appliedValue.genre].form;
      const slot = form.findIndex(s => s.role === wantRole);
      if (slot >= 0) this.index = this.appliedValue.form === 'song' ? slot : this.index + mod(slot - (this.index % form.length), form.length);
    }
    this.activeCueValue = cue;
    this.activeCueFromBar = cue ? 0 : undefined;
    this.activeCueStartEnergy = cueStartEnergy;
    this.phraseFinal = this.finishing || cue === 'resolve' || (this.appliedValue.form === 'song' && this.index >= songPlan(this.appliedValue.songLength).length - 1);
    this.phraseNext = this.nextKey();
    const context = {
      calls: this.trading ? this.calls : undefined,
      final: this.phraseFinal,
      next: this.phraseNext,
      ...(this.activeEmotionPath.length ? { emotionPath: this.activeEmotionPath } : {}),
      ...(cue ? { cue, cueFromBar: 0, ...(cueStartEnergy !== undefined ? { cueStartEnergy } : {}) } : {}),
    };
    const phrase = composePhrase(this.appliedValue, this.index, 0, context);
    this.phrase = phrase;
    if (this.record.phrases.length < 1024) this.record.phrases.push({ phrase, time: this.clock() }); else this.record.truncated = true;
    const score = { events: phrase.events, length: phrase.length, options: this.appliedValue, setup: this.setupFor(phrase) };
    if (chain) this.transport.chain(score); else this.transport.start(score, true);
    if (this.transport.running) this.hooks.onPhrase?.(phrase);
  }
  /** Program changes only when they differ from what the output last received. */
  private setupFor(phrase: Phrase): number[][] | undefined {
    if (!phrase.setup) { this.programKey = ''; return undefined; }
    const key = JSON.stringify(phrase.setup);
    if (key === this.programKey) return undefined;
    this.programKey = key;
    return phrase.setup;
  }
  /** Key of the phrase after this one, as the selected options would make it. */
  private nextKey(): PhraseKey | undefined {
    const next = this.queuedSectionValue ?? (this.repeatValue ? this.index : this.index + 1);
    return this.finishing || (this.target.form === 'song' && next >= songPlan(this.target.songLength).length) ? undefined : phraseKey(this.target, next);
  }
  /** Keep the merged score, including the new event IDs referenced by live dispatches. */
  private revised(previous: Phrase, phrase: Phrase, from: number): void {
    const recorded = this.record.phrases.at(-1);
    if (recorded?.phrase === previous) recorded.phrase = phrase;
    this.phrase = phrase;
    this.hooks.onRevise?.(phrase, from);
  }
  /**
   * Recompose the rest of the phrase from the next bar line when bar-level controls or cues trigger,
   * or from the last bar when the next phrase's key no longer matches the one this phrase leads into.
   */
  private reviseBar(beat: number): void {
    const phrase = this.phrase;
    if (!phrase || this.cutAtBeat !== undefined) return;
    const from = (Math.floor(beat / this.barBeats + 1e-9) + 1) * this.barBeats;
    const next = this.nextKey();
    const rekey = from === phrase.length - this.barBeats && JSON.stringify(next) !== JSON.stringify(this.phraseNext);
    const barChanged = this.tradeDirty || !sameBarLevel(this.target, this.appliedValue);
    const cue = this.queuedCueValue;
    if (!barChanged && !rekey && !cue && this.queuedSectionValue === undefined) return;
    // Wait until the half beat before the bar line, so a dragged slider recomposes once per bar.
    if (from >= phrase.length || from - beat > .5 || from <= this.transport.horizon) return;
    if (this.queuedSectionValue !== undefined) {
      this.transport.replaceFrom(from, [], from); this.cutAtBeat = from; return;
    }

    if (cue && CUT_CUES.has(cue)) {
      this.transport.replaceFrom(from, [], from);
      this.cutAtBeat = from;
      this.launchCue = cue;
      this.queuedCueValue = undefined;
      return;
    }

    this.tradeDirty = false;
    let options = normalizeOptions({ ...this.appliedValue, ...Object.fromEntries(BAR_LEVEL.map(key => [key, this.target[key]])) });
    const bar = from / this.barBeats;
    const tag = ++this.revision;
    if (cue === 'variation' || cue === 'theme') {
      const variation = cue === 'theme' ? 0 : ((this.target.variation ?? 0) + 1) % 1024;
      this.target = normalizeOptions({ ...this.target, variation });
      options = normalizeOptions({ ...options, variation });
      this.activeCueValue = cue; this.activeCueFromBar = bar;
      this.queuedCueValue = undefined;
    } else if (cue === 'fill') {
      this.activeCueValue = cue; this.activeCueFromBar = bar; this.queuedCueValue = undefined;
    }

    if (cue === 'resolve') {
      const revised = composePhrase(options, this.index, 0, { final: true, cue: 'resolve', cueFromBar: bar });
      const events = revised.events.filter(e => e.start >= from - 1e-9).map(e => ({ ...e, id: `${e.id}~r${tag}` }));
      const endBeat = from + this.barBeats;
      this.transport.replaceFrom(from, events, endBeat);
      this.cutAtBeat = endBeat;
      this.appliedValue = options;
      this.activeCueValue = 'resolve';
      this.activeCueFromBar = bar;
      this.activeCueStartEnergy = undefined;
      this.queuedCueValue = undefined;
      this.revised(phrase, {
        ...revised, options, length: endBeat, closed: true, cadence: 'authentic', cue: 'resolve',
        events: [...phrase.events.filter(e => e.start < from - 1e-9).map(e => e.start + e.duration > endBeat ? { ...e, duration: Math.max(.01, endBeat - e.start) } : e), ...events],
        bars: [...phrase.bars.slice(0, bar), revised.bars[bar]],
      }, from);
      return;
    }

    if (cue === 'crescendo') {
      const startEnergy = options.energy;
      const peakEnergy = clamp(Math.max(startEnergy + .3, .8), 0, 1);
      if (this.target.energy === startEnergy) this.target = normalizeOptions({ ...this.target, energy: peakEnergy });
      options = normalizeOptions({ ...options, energy: peakEnergy });
      this.activeCueValue = 'crescendo';
      this.activeCueFromBar = bar;
      this.activeCueStartEnergy = startEnergy;
      this.queuedCueValue = undefined;
    } else if (cue === 'breakdown') {
      this.activeCueValue = 'breakdown';
      this.activeCueFromBar = bar;
      this.activeCueStartEnergy = undefined;
      this.queuedCueValue = undefined;
    } else if (this.target.energy !== this.appliedValue.energy && (this.activeCueValue === 'crescendo' || this.activeCueValue === 'breakdown')) {
      this.activeCueValue = undefined;
      this.activeCueFromBar = undefined;
      this.activeCueStartEnergy = undefined;
    }

    if (from === phrase.length - this.barBeats) this.phraseNext = next;
    const activeInPhrase = this.activeCueValue === 'crescendo' || this.activeCueValue === 'breakdown' || this.activeCueValue === 'fill' || this.activeCueValue === 'theme' ? this.activeCueValue : undefined;
    const revised = composePhrase(options, this.index, 0, {
      calls: this.trading ? this.calls : undefined,
      final: this.phraseFinal,
      next: this.phraseNext,
      ...(this.activeEmotionPath.length ? { emotionPath: this.activeEmotionPath } : {}),
      ...(activeInPhrase ? {
        cue: activeInPhrase,
        cueFromBar: this.activeCueFromBar ?? bar,
        ...(this.activeCueStartEnergy !== undefined ? { cueStartEnergy: this.activeCueStartEnergy } : {}),
      } : {}),
    });
    const events = revised.events.filter(e => e.start >= from - 1e-9).map(e => ({ ...e, id: `${e.id}~r${tag}` }));
    this.transport.replaceFrom(from, events);
    this.appliedValue = options;
    this.revised(phrase, {
      ...revised, options,
      events: [...phrase.events.filter(e => e.start < from - 1e-9), ...events],
      bars: [...phrase.bars.slice(0, bar), ...revised.bars.slice(bar)],
    }, from);
  }
}
