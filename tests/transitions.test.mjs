import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGE_TYPES,
  CONCLUSION_TYPES,
  FAMILIES,
  GENRES,
  TRANSITION_LABELS,
  TRANSITION_STYLES,
  ComposerSession,
  compose,
  composePhrase,
  normalizeOptions,
  scoreMetrics,
} from '../dist/index.js';

const mod = (n, d) => ((n % d) + d) % d;

test('final bars produce varied, active musical conclusions instead of a single frozen chord', () => {
  const seen = new Set();
  for (const genre of GENRES) {
    for (const emotion of ['joy', 'sadness', 'anger', 'surprise']) {
      for (const energy of [.2, .75]) {
        const score = compose({ genre, emotion, energy, bars: 8, seed: `end-${genre}-${emotion}-${energy}` });
        const phrase = score.phrases[0];
        const finalBar = phrase.bars[7];
        assert(CONCLUSION_TYPES.includes(finalBar.transition), `${genre}/${emotion}: final bar gets a conclusion type, got ${finalBar.transition}`);
        seen.add(finalBar.transition);

        // Final bar harmony is never a single static whole-bar block of simultaneous onset-only notes:
        // every conclusion has multi-event motion across bass, harmony, or melody inside bar 7.
        const bar7Events = phrase.events.filter(e => e.start >= 28 - 1e-9);
        const distinctOnsets = new Set(bar7Events.map(e => Math.round(e.start * 100)));
        assert(distinctOnsets.size >= 2, `${genre}/${emotion}/${finalBar.transition}: final bar has musical motion, not one frozen block`);

        // Final melody note still closes cleanly on the tonic pitch class.
        const mel = bar7Events.filter(e => e.part === 'melody');
        if (mel.length) {
          assert.equal(mel[0].start, 28, `${genre}/${emotion}: downbeat arrival`);
          assert.equal(mod(mel.at(-1).pitch, 12), phrase.root, `${genre}/${emotion}: closes on tonic`);
        }
      }
    }
  }
  for (const kind of CONCLUSION_TYPES) {
    assert(seen.has(kind), `conclusion type "${kind}" should occur organically`);
  }
});

test('non-final phrase boundaries and interior bars use all eight bridge types idiomatically', () => {
  const seen = new Set();
  for (const genre of GENRES) {
    for (const emotion of FAMILIES) {
      const score = compose({ genre, emotion, energy: .68, dynamics: .5, bars: 16, seed: `br-${genre}-${emotion}` });
      const firstPhraseLastBar = score.phrases[0].bars[7];
      assert(BRIDGE_TYPES.includes(firstPhraseLastBar.transition), `${genre}/${emotion}: phrase 0 bar 7 bridges into phrase 1`);
      for (const phrase of score.phrases) {
        for (const bar of phrase.bars) {
          if (bar.transition) {
            assert(bar.transition in TRANSITION_LABELS);
            seen.add(bar.transition);
          }
        }
      }
    }
  }
  for (const kind of BRIDGE_TYPES) {
    assert(seen.has(kind), `bridge type "${kind}" should occur across genres`);
  }
});

test('every transition style override validates, stays musical and produces zero overlaps', () => {
  assert.throws(() => normalizeOptions({ transitions: 'bogus' }), RangeError);
  assert.equal('transitions' in normalizeOptions({ transitions: 'auto' }), false, 'auto is omitted from normalized options');

  for (const style of TRANSITION_STYLES) {
    for (const genre of ['pop', 'rock', 'jazz', 'house', 'galant', 'ambient', 'funk', 'latin']) {
      const score = compose({ genre, transitions: style, energy: .72, dynamics: .4, bars: 16, seed: `sty-${style}-${genre}` });
      for (const phrase of score.phrases) {
        const ends = new Map();
        for (const e of phrase.events) {
          assert(e.start >= phrase.start && e.start + e.duration <= score.length + 1e-9, `${style}/${genre}: within score`);
          const addr = `${e.channel}:${e.pitch}`;
          assert((ends.get(addr) ?? 0) <= e.start + 1e-8, `${style}/${genre}: no overlap on ${addr} at ${e.start}`);
          ends.set(addr, e.start + e.duration);
        }
      }
      const m = scoreMetrics(score);
      assert.equal(m.chordTones, 1, `${style}/${genre}: strong-beat chord tones preserved`);
      assert(m.maxLeap <= 12, `${style}/${genre}: leap ${m.maxLeap} <= 12`);
      if (genre === 'galant' || genre === 'ambient') {
        assert.equal(score.events.filter(e => e.part === 'percussion').length, 0, `${style}/${genre}: stays drum-free`);
      }
    }
  }

  // Drum fills include pitched tom cascades (43..48) in addition to snares and hats.
  const dramaticRock = compose({ genre: 'rock', transitions: 'dramatic', energy: .85, bars: 32, seed: 'toms' });
  assert(dramaticRock.events.some(e => e.part === 'percussion' && [43, 45, 47, 48].includes(e.pitch)), 'dramatic drum fills include tom cascades');
});

test('transitions option applies at the next bar in live ComposerSession and resolve cues conclude cleanly', () => {
  const revisions = [];
  const session = new ComposerSession(
    { genre: 'pop', tempo: 60, energy: .65, seed: 'live-trans' },
    { send: () => {} },
    { onRevise: (p, from) => revisions.push({ p, from }) },
    { clock: 'host' },
  );
  session.start();
  session.advance(1);
  session.update({ transitions: 'dramatic' });
  assert.deepEqual(session.pending, { bar: true, phrase: false });
  session.advance(2.6);
  assert.equal(revisions.length, 1);
  assert.equal(session.applied.transitions, 'dramatic');

  // Resolve cue ends on a conclusion gesture rather than a static brick.
  const resolved = composePhrase({ genre: 'pop', energy: .7, seed: 'res-end' }, 0, 0, { final: true, cue: 'resolve', cueFromBar: 2 });
  assert(CONCLUSION_TYPES.includes(resolved.bars[2].transition));
  const lastBarEvents = resolved.events.filter(e => e.start >= 8 - 1e-9);
  assert(new Set(lastBarEvents.map(e => Math.round(e.start * 100))).size >= 2);
  session.stop();
});
