import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureBar, composePhrase, ComposerSession, normalizeOptions, PARTS } from '../dist/index.js';

test('a pinned lead retains spacing across chords, generators and meters without taking over cadences', () => {
  const source = composePhrase({ genre: 'neo-soul', swing: .15 });
  const pinned = captureBar(source, 0);
  const options = normalizeOptions({ pinned, meter: '7/8', root: 5, mode: 'minor', algorithm: 'sieve' });
  assert.throws(() => captureBar(composePhrase({ parts: ['bass'] }), 0), /No melody/);
  assert.throws(() => captureBar(source, 10), RangeError);
  assert.throws(() => normalizeOptions({ pinned: [...pinned, ...pinned] }), RangeError);
  assert.throws(() => normalizeOptions({ pinned: [{ ...pinned[0], length: NaN }] }), RangeError);
  assert.throws(() => normalizeOptions({ pinned: [] }), RangeError);
  assert.notEqual(options.pinned[0], pinned[0]);
  const result = composePhrase(options, 1, undefined, { final: true });
  for (const i of [0, 4]) {
    const start = result.bars[i].start;
    const notes = result.events.filter(e => e.motifId === 'pinned' && e.start >= start && e.start < start + 3.5);
    assert.equal(notes.length, pinned.length);
    assert(result.bars[i].pitches.some(p => (p - notes[0].pitch) % 12 === 0));
    notes.forEach((note, j) => assert(Math.abs((note.start - start) / 3.5 - pinned[j].at) < 1e-7));
  }
  assert(!result.events.some(e => e.start >= result.bars[7].start && e.motifId === 'pinned'));
  for (const patch of [{ parts: ['bass'] }, { variation: 1 }, { form: 'song' }]) {
    assert(!composePhrase({ ...options, ...patch }).events.some(e => e.motifId === 'pinned'));
  }
});

test('Theme brings back a pinned bar immediately at a live bar boundary', () => {
  let current;
  const session = new ComposerSession({}, { send() {} }, {
    onPhrase: phrase => { current = phrase; }, onRevise: phrase => { current = phrase; },
  }, { clock: 'host' });
  session.start();
  const pinned = captureBar(current, 0);
  session.update({ pinned });
  session.cue('theme');
  session.advance(4);
  assert.equal(current.events.filter(e => e.start >= 4 && e.start < 8 && e.motifId === 'pinned').length, pinned.length);
  assert(!current.events.some(e => e.start < 4 && e.motifId === 'pinned'));
  session.update({ pinned: undefined });
  session.advance(4);
  assert(!current.events.some(e => e.start >= 8 && e.motifId === 'pinned'));
  session.stop();
});

test('two-bar MIDI trades respect rests, chord attacks, player interruptions and phrase resets', () => {
  const played = [];
  let phrase;
  const session = new ComposerSession({ meter: '6/8', parts: [...PARTS] }, {
    send: bytes => { if (bytes[0] === 144) played.push(bytes[1]); },
  }, { onPhrase: p => { phrase = p; }, onRevise: p => { phrase = p; } }, { clock: 'host' });
  session.setTrading(true);
  session.start();
  assert(!phrase.events.some(e => ['melody', 'answer'].includes(e.part) && e.start < 6));
  session.receiveMidi([144, 60, 100]);
  session.receiveMidi([144, 67, 95]);
  session.advance(.5);
  session.receiveMidi([153, 36, 80]);
  session.receiveMidi([144, 65, 0]);
  session.advance(.5);
  session.receiveMidi([144, 69, 100]);
  session.advance(2);
  session.receiveMidi([144, 62, 100]);
  session.advance(.75);
  session.receiveMidi([144, 65, 100]);
  session.advance(2.25);
  const replies = phrase.events.filter(e => e.motifId === 'player');
  assert.deepEqual(replies.map(e => e.start), [6, 7, 9, 9.75]);
  assert.equal(replies[0].degree, 4);
  assert.deepEqual(session.recording.phrases[0].phrase.events.filter(e => e.motifId === 'player'), replies);
  assert.equal(played.length, 1);
  session.receiveMidi([144, 72, 80]);
  assert(session.playerTookOver);
  for (let i = 0; i < 12; i++) session.advance(.5);
  assert.equal(played.length, 1);
  assert(!session.playerTookOver);
  session.advance(12);
  assert(!phrase.events.some(e => e.motifId === 'player'));
  session.setTrading(false);
  session.advance(3);
  assert(phrase.events.some(e => e.part === 'melody' && e.start >= 3 && e.start < 6));
  session.stop();
});
