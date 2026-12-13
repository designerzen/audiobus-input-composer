import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileCycle, normalizeOptions, composePhrase, ComposerSession, captureBar, beatsPerBar, METERS, compose, scoreToMidi } from '../dist/index.js';

const starts = hits => hits.map(h => h.start);
const values = hits => hits.map(h => h.value);
const drums = (source, patch) => compileCycle('percussion', { source, ...patch });
const cycles = {
  melody: { source: '0 [2 4] ~ <6 3>' },
  percussion: { source: 'bd*4, ~ sd ~ sd, hh*8' },
  bass: { source: '0(3,8)', transform: 'ply', every: 2 },
};

test('subdivision, stacking, weights, alternation and Euclidean rotation have distinct time semantics', () => {
  const q = drums('bd@2 [sd hh] <~ [cp rim]>, bd');
  assert.deepEqual(starts(q(0)), [0, .5, .625]);
  assert.deepEqual(values(q(1)), ['bd', 'sd', 'hh', 'cp', 'rim']);
  assert.deepEqual(starts(q(1)), [0, .5, .625, .75, .875]);
  assert.deepEqual(starts(drums('bd*2 sd')(0)), [0, .25, .5]);
  assert.deepEqual(starts(drums('bd!2 sd')(0)), [0, .333333333333, .666666666667]);
  assert.deepEqual(starts(drums('bd(3,8,1)')(0)), [.125, .5, .875]);
  assert.deepEqual(values(drums('<bd <cp rim>>')(3)), ['rim']);
});

test('seeded query windows preserve identity and only the true start attacks', () => {
  const q = drums('bd, sd*3, hh*16?');
  for (const boundary of [.17, 1/3, .5, 2/3, .875]) {
    const left = q(6, 'set', 0, boundary), right = q(6, 'set', boundary, 1);
    assert.deepEqual([...left, ...right].filter(h => h.attack).map(h => h.id), q(6, 'set').map(h => h.id));
    assert.equal(right[0].attack, false);
    assert.equal(right[0].partStart, boundary);
    assert.equal(right[0].start, 0);
    assert.equal(right[0].end, 1);
    assert.deepEqual(q(6, 'set', boundary, boundary), []);
  }
  assert.notDeepEqual(q(6, 'other'), q(6, 'set'));
  assert.throws(() => q(0, '', .8, .7), RangeError);
});

test('last-of transforms mirror rests, repeat cycles, ratchet events and thin deterministically', () => {
  const q = transform => drums('bd ~ sd ~', { transform });
  assert.deepEqual(starts(q('reverse')(2)), [0, .5]);
  assert.deepEqual(starts(q('reverse')(3)), [.25, .75]);
  assert.deepEqual(values(q('fast')(3)), ['bd','sd','bd','sd']);
  assert.deepEqual(values(q('ply')(3)), ['bd','bd','sd','sd']);
  const moving = drums('bd*4', { transform: 'chunk', every: 1 });
  assert.deepEqual(starts(moving(0)), [0, .125, .25, .5, .75]);
  assert.deepEqual(starts(moving(1)), [0, .25, .375, .5, .75]);
  const thin = drums('hh*16', { transform: 'thin', every: 1 });
  assert.deepEqual(thin(1), thin(1));
  assert.equal(thin(1)[0].start, 0);
  assert(thin(1).length < 16);
});

test('invalid hidden branches, role mistakes and excessive expansion fail before live replacement', () => {
  for (const source of ['', ' ', '<bd [hh>', 'bd,', 'bd*0', 'bd(7,5)', 'bd(1,82)', 'bd*3@0',
    '<bd 5>', '[[[[[[bd]]]]]]', 'bd '.repeat(65), '[hh*32]*32', 'bd [sd [hh*32]]', '[]', 'globalThis.x()']) {
    assert.throws(() => drums(source), RangeError, source);
  }
  for (const invalid of [null, [], { other: { source: 'x' } }, { melody: { source: '1, 2' } },
    { percussion: { source: 'bd', mode: 'mask' } }, { bass: { source: '2', every: 3 } },
    { bass: { source: '2', transform: 'wrong' } }, { melody: { source: '0*32 1', transform: 'fast' } }]) {
    assert.throws(() => normalizeOptions({ cycles: invalid }), RangeError);
  }
  const copy = normalizeOptions({ cycles });
  assert.notEqual(copy.cycles.melody, cycles.melody);
  assert.deepEqual(compose({ cycles: {} }), compose());
});

test('all three parts fit the performed meter and leave the final cadence untouched', () => {
  for (const meter of METERS) {
    const span = beatsPerBar(meter);
    const score = compose({ cycles, meter, bars: 8 });
    const first = score.events.filter(e => e.start < span);
    assert.equal(first.filter(e => e.part === 'percussion').length, 14);
    assert.deepEqual(starts(first.filter(e => e.part === 'bass')), [0, .375 * span, .75 * span]);
    assert.equal(score.events.filter(e => e.start >= span && e.start < 2 * span && e.part === 'bass').length, 6);
    assert.deepEqual(starts(first.filter(e => e.part === 'melody')), [0, .25 * span, .375 * span, .75 * span]);
    assert(!score.events.some(e => e.start >= 7 * span && e.reason.startsWith('Live ')));
    assert(score.events.some(e => e.start >= 7 * span && e.part === 'melody'));
    assert(scoreToMidi(score).length > 100);
    const ends = new Map();
    for (const e of score.events) {
      const key = [e.part, e.pitch].join('/');
      assert((ends.get(key) ?? 0) <= e.start + 1e-8);
      ends.set(key, e.start + e.duration);
    }
  }
});

test('stacked grids release a shared drum before each retrigger, even with timing feel', () => {
  for (const meter of METERS) {
    const phrase = composePhrase({ meter, cycles: { percussion: { source: 'bd*13, bd*14' } } });
    const hits = phrase.events.filter(e => e.pitch === 36 && e.part === 'percussion' && e.start < beatsPerBar(meter));
    assert.equal(hits.length, 26);
    for (const [i, hit] of hits.entries()) {
      if (!i) continue;
      const prev = hits[i - 1];
      assert(prev.start + prev.duration <= hit.start);
      assert(prev.start + prev.duration + (prev.timing ?? 0) <= hit.start + (hit.timing ?? 0));
    }
  }
});

test('a gate checks attacks without slicing sustained notes, and quoted or muted parts retain priority', () => {
  const base = composePhrase();
  const mask = composePhrase({ cycles: { percussion: { source: 'x ~ x', mode: 'mask' }, bass: { source: 'x ~ ~ ~', mode: 'mask' } } });
  const attacks = p => starts(p.events.filter(e => e.part === 'percussion' && e.start < 4));
  assert.deepEqual(attacks(mask), attacks(base).filter(t => t < 4/3 || t >= 8/3));
  assert.equal(mask.events.find(e => e.part === 'bass').duration, base.events.find(e => e.part === 'bass').duration);
  const pinned = captureBar(base, 0);
  const p = composePhrase({ cycles, pinned, parts: ['melody'] });
  assert(p.events.every(e => e.part === 'melody'));
  assert(p.events.filter(e => e.start < 4).every(e => e.motifId === 'pinned'));
  assert(p.events.some(e => e.start === 4 && e.motifId === 'cycle'));
  const listen = composePhrase({ cycles }, 0, 0, { calls: new Map([[0, pinned]]) });
  assert(!listen.events.some(e => e.part === 'melody' && e.start < 8));
  assert(listen.events.some(e => e.motifId === 'player' && e.start === 8));
});

test('programming the lead preserves answer space and unrelated instrumental bridges', () => {
  const phrase = composePhrase({ seed: 'a', parts: ['bass', 'melody', 'percussion', 'answer', 'harmony'],
    cycles: { melody: { source: '0 ~ ~ ~' } } });
  assert(phrase.bars.slice(0, 7).some(bar => bar.transition === 'bass-walk'));
  assert(phrase.events.some(e => e.part === 'answer' && e.start < 4));
  for (let bar = 0; bar < 7; bar++) {
    const lead = phrase.events.filter(e => e.part === 'melody' && Math.floor(e.start / 4) === bar);
    assert.deepEqual(starts(lead), [4 * bar]);
  }
});

test('a bar edit keeps absolute phase and prior attacks, bad edits leave the queued cycle intact', () => {
  const revisions = [];
  const session = new ComposerSession({}, { send() {} }, { onRevise: (p, from) => revisions.push([p, from]) }, { clock: 'host' });
  session.start();
  session.update({ cycles: { percussion: { source: '<bd sd>' } } });
  assert.throws(() => session.update({ cycles: { percussion: { source: 'hh [oops' } } }));
  assert.equal(session.applied.cycles, undefined);
  session.advance(4);
  const [p, from] = revisions[0];
  assert.equal(from, 4);
  assert.deepEqual(p.events.filter(e => e.part === 'percussion' && e.start >= 4 && e.start < 8).map(e => e.pitch), [38]);
  assert(!p.events.some(e => e.start < 4 && e.reason.startsWith('Live ')));
  session.update({ cycles: undefined });
  session.advance(4);
  assert.equal(session.applied.cycles, undefined);
  session.stop();
});
