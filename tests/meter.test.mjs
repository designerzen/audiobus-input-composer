import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatsPerBar, compose, composePhrase, ComposerSession, GENRES, PARTS, scoreToMidi } from '../dist/index.js';

test('meters determine note lifetimes, bar positions, phrase starts and MIDI signatures', () => {
  assert.throws(() => compose({ meter: '8/0' }), RangeError);
  for (const [meter, span, signature] of [['3/4', 3, [3, 2, 24]], ['6/8', 3, [6, 3, 36]], ['7/8', 3.5, [7, 3, 12]]]) {
    assert.equal(beatsPerBar(meter), span);
    const piece = compose({ meter, form: 'song', songLength: 'short' });
    assert.equal(piece.length, span * 48);
    assert.equal(composePhrase({ meter }, 2).start, 16 * span);
    assert(Buffer.from(scoreToMidi(piece)).includes(Buffer.from([255, 88, 4, ...signature, 8])));
    for (const genre of GENRES) {
      // Finite arrangements close held pads at section boundaries. Ambient loops allow overhang.
      const score = compose({ meter, genre, form: 'song', songLength: 'short', parts: [...PARTS], energy: .8 });
      const ends = new Map();
      score.phrases.flatMap(p => p.bars).forEach((b, i) => assert.equal(b.start, i * span));
      for (const e of score.events) {
        const address = e.channel + '/' + e.pitch;
        assert((ends.get(address) ?? 0) <= e.start + 1e-7, [meter, genre, e.start, address].join(' '));
        assert(e.start + e.duration <= score.length + 1e-7);
        ends.set(address, e.start + e.duration);
      }
    }
  }
});

test('three quarter notes and two dotted beats have different accents at the same tempo', () => {
  const first = (meter, genre = 'pop') => composePhrase({ meter, genre }, 0).events.filter(e => e.start < 3);
  const drums = meter => first(meter).filter(e => e.part === 'percussion' && e.pitch < 40).map(e => e.start);
  assert.deepEqual(drums('3/4'), [0, 1, 2]);
  assert.deepEqual(drums('6/8'), [0, 1.5]);
  const waltz = first('3/4', 'waltz');
  assert.deepEqual([...new Set(waltz.filter(e => e.part === 'harmony').map(e => e.start))], [1, 2]);
});

test('live meter waits for the phrase while bar cues and resolve obey the sounding meter', () => {
  const revisions = [];
  const session = new ComposerSession({ meter: '7/8' }, { send() {} },
    { onRevise: (phrase, from) => revisions.push([from, phrase.length]) }, { clock: 'host' });
  session.start();
  session.update({ meter: '3/4', energy: .2 });
  assert.equal(session.nextBarTarget.beatsUntil, 3.5);
  session.advance(3.5);
  assert.deepEqual(revisions[0], [3.5, 28]);
  assert.equal(session.pending.phrase, true);
  session.advance(24.5);
  assert.equal(session.applied.meter, '3/4');
  session.cue('resolve');
  session.advance(3);
  assert.deepEqual(revisions.at(-1), [3, 6]);
  session.finish();
  session.advance(3);
  assert(!session.running);
});
