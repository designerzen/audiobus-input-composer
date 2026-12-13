import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composePhrase, ComposerSession, material, normalizeOptions, PARTS, validateEvents } from '../dist/index.js';

const motif = [0, 1, 3, 4];
const generate = (algorithm, bar, energy = .6) => material(normalizeOptions({ algorithm, energy }), 0, bar, motif);
const inBar = (phrase, bar, part = 'melody') => phrase.events.filter(e =>
  e.part === part && Math.floor((e.start - phrase.start) / 4) === bar);
const rhythm = (phrase, bar) => inBar(phrase, bar).map(e => e.start % 4);

test('the eight styles have audible differences in the first bar at the same energy', () => {
  const part = (genre, role) => inBar(composePhrase({ genre, energy: .5 }, 0), 0, role);
  const drum = (genre, pitch) => part(genre, 'percussion').filter(e => e.pitch === pitch);
  const disco = part('disco', 'bass');
  assert.equal(disco[1].pitch - disco[0].pitch, 12);
  assert(drum('neo-soul', 38).some(e => e.timing > .025));
  assert.deepEqual(drum('reggaeton', 38).map(e => Math.round(e.start * 4)), [3, 6, 11, 14]);
  assert.equal(drum('amapiano', 70).length, 16);
  assert.deepEqual(drum('dub', 36).map(e => e.start), [2]);
  assert.equal(part('trance', 'bass').filter(e => !Number.isInteger(e.start)).length, 12);
  assert.equal(part('post-rock', 'bass').length, 1);
  assert(drum('idm', 36).some(e => !Number.isInteger(e.start)));
});

test('experimental processes keep their distinct time and pitch rules before harmonic realisation', () => {
  const patterns = new Set();
  for (const algorithm of ['phase', 'mirror', 'additive', 'sieve', 'thue-morse', 'logistic']) {
    const pattern = Array.from({ length: 8 }, (_, bar) => {
      const m = generate(algorithm, bar);
      assert.deepEqual(m, generate(algorithm, bar));
      assert.equal(m.gates[0], 1);
      assert(m.degrees.every(n => Number.isInteger(n) && n >= 0 && n < 7));
      return [m.degrees, m.gates];
    });
    patterns.add(JSON.stringify(pattern));
  }
  assert.equal(patterns.size, 6);
  assert.deepEqual(generate('phase', 0), generate('phase', 4));
  assert.notDeepEqual(generate('phase', 0).gates, generate('phase', 1).gates);
  assert.deepEqual(generate('mirror', 1).degrees.reverse(), generate('mirror', 2).degrees);
  assert.deepEqual(generate('additive', 0).gates, [1, 1, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(generate('sieve', 0).gates, [1, 0, 1, 1, 0, 0, 1, 1]);
  assert.deepEqual(generate('thue-morse', 0).degrees, [0, 6, 4, 4, 0, 1, 3, 3]);
});

test('choruses recall a seed-specific call across energy, generator and variation changes', () => {
  const patterns = new Set();
  for (let i = 0; i < 10; i++) {
    const options = { form: 'song', seed: 'recall-' + i, parts: [...PARTS], exploration: 1 };
    const first = composePhrase(options, 3);
    const last = composePhrase({ ...options, algorithm: 'logistic', energy: 1, variation: 3 }, 8);
    const call = rhythm(first, 0);
    assert.equal(call.length, 4);
    assert.deepEqual(call, rhythm(last, 0));
    assert.deepEqual(call, rhythm(last, 4));
    patterns.add(call.join());
    validateEvents(last.events);
    for (const bar of [1, 5]) {
      const lead = inBar(last, bar);
      assert(lead.every(e => e.start + e.duration <= last.start + bar * 4 + 3));
      const answer = inBar(last, bar, 'answer');
      assert(answer.length > 0);
      if (lead.length >= 2) {
        const direction = notes => Math.sign(notes.at(-1).pitch - notes.at(-2).pitch);
        assert.equal(answer.length, 2);
        assert.equal(direction(answer), direction(lead));
      }
    }
  }
  assert(patterns.size >= 3);
});

test('Explore changes lead rhythm while keeping chords and cadence, with a neutral reset', () => {
  for (const exploration of [NaN, -.01, 1.01]) assert.throws(() => normalizeOptions({ exploration }), RangeError);
  assert.deepEqual(normalizeOptions({ exploration: .5 }), normalizeOptions());
  const make = exploration => composePhrase({ exploration, algorithm: 'phase' }, 0, 0, { final: true });
  const calm = make(0), busy = make(1);
  assert.deepEqual(calm.bars.map(b => b.chord), busy.bars.map(b => b.chord));
  assert.equal(inBar(calm, 7).at(-1).pitch % 12, calm.root);
  assert.equal(inBar(busy, 7).at(-1).pitch % 12, busy.root);
  const shapes = p => new Set(p.bars.slice(0, 7).map((_, bar) => rhythm(p, bar).join()));
  assert(shapes(calm).size < shapes(busy).size);
});

test('whole-beat host updates the next bar once, preserves the past and returns from song to loop', () => {
  let initial;
  const revisions = [];
  const session = new ComposerSession({ form: 'song', songLength: 'short' }, { send() {} }, {
    onPhrase: p => { initial = p; }, onRevise: (p, from) => revisions.push({ p, from }),
  }, { clock: 'host' });
  session.start(1);
  session.update({ exploration: .9, algorithm: 'phase', algorithmMix: { secondary: 'mirror', mode: 'split' } });
  assert.deepEqual(session.pending, { bar: true, phrase: false });
  session.advance(4);
  assert.equal(revisions.length, 1);
  assert.equal(revisions[0].from, 4);
  assert.deepEqual(inBar(revisions[0].p, 0), inBar(initial, 0));
  assert.equal(session.applied.algorithm, 'phase');
  assert.equal(session.applied.exploration, .9);
  session.cue('fill');
  session.update({ algorithmMix: undefined, exploration: .5 });
  session.advance(4);
  assert.equal(session.activeCue, 'fill');
  assert.equal(session.applied.algorithmMix, undefined);
  assert.equal(session.applied.exploration, undefined);
  session.advance(4);
  assert.equal(session.activeCue, undefined);
  session.repeatSection(true);
  session.requestSection(5);
  session.update({ form: 'loop' });
  assert.equal(session.queuedSection, undefined);
  assert.equal(session.repeating, false);
  session.advance(20);
  assert.equal(session.applied.form, undefined);
  assert.equal(session.sectionIndex, 0);
  assert.equal(session.running, true);
  session.stop();
});
