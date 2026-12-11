import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compose, composePhrase, normalizeOptions, songPlan, ComposerSession, PARTS, PART_CHANNELS, GENRES, scoreToMidi, validateEvents } from '../dist/index.js';

test('song lengths create complete deterministic forms with distinct orchestration and a closed ending', () => {
  for (const [songLength, count] of [['short', 6], ['standard', 10], ['long', 14]]) {
    const options = { form: 'song', songLength, seed: 'song', parts: [...PARTS] };
    const score = compose(options);
    assert.deepEqual(score, compose(options));
    assert.equal(score.phrases.length, count);
    assert.equal(score.length, count * 32);
    assert.equal(score.options.bars, count * 8);
    assert.equal(score.phrases[0].section, 'Intro');
    assert.equal(score.phrases.at(-1).section, 'Outro');
    assert(score.phrases.at(-1).closed);
    assert(!score.phrases[0].events.some(e => e.part === 'melody'));
    const chorus = score.phrases.find(p => p.section === 'Chorus');
    assert(chorus.events.some(e => e.part === 'melody'));
    assert(chorus.events.some(e => e.part === 'arp'));
    assert(score.phrases.find(p => p.section.startsWith('Verse')).events.every(e => e.part !== 'pad' && e.part !== 'arp'));
    assert(score.phrases.every((p, i) => p.start === i * 32 && p.songPosition === i));
    validateEvents(score.events);
    assert.equal(new TextDecoder().decode(scoreToMidi(score).slice(0, 4)), 'MThd');
    assert.equal(JSON.stringify(JSON.parse(JSON.stringify(score))), JSON.stringify(score));
  }
});

test('optional layers have dedicated channels and valid lifetimes across every genre', () => {
  const found = new Set();
  for (const genre of GENRES) {
    const score = compose({ genre, form: 'song', songLength: 'short', parts: [...PARTS], energy: .8 });
    const ends = new Map();
    for (const e of score.events) {
      found.add(e.part);
      assert.equal(e.channel, PART_CHANNELS[e.part]);
      assert(e.start >= 0 && e.start < score.length);
      assert(e.start + e.duration <= score.length + 1e-8);
      const key = `${e.channel}:${e.pitch}`;
      assert((ends.get(key) ?? 0) <= e.start + 1e-8, `${genre}: overlap at ${key}`);
      ends.set(key, e.start + e.duration);
    }
  }
  assert.deepEqual([...found].sort(), [...PARTS].sort());
  assert.equal(compose({ form: 'song', parts: [] }).events.length, 0);
  const plan = songPlan(); plan[0].parts.length = 0;
  assert(songPlan()[0].parts.length > 0, 'public plans are independent copies');
});

test('variation changes surface material while preserving harmony and can restore the theme', () => {
  const base = composePhrase({ seed: 'vary', parts: [...PARTS] }, 1);
  const varied = composePhrase({ seed: 'vary', variation: 1, parts: [...PARTS] }, 1);
  assert.deepEqual(base.bars.map(b => b.pitches), varied.bars.map(b => b.pitches));
  const melody = p => p.events.filter(e => e.part === 'melody').map(e => [e.pitch, e.start, e.duration]);
  assert.notDeepEqual(melody(base), melody(varied));
  assert.deepEqual(base, composePhrase({ seed: 'vary', variation: 0, parts: [...PARTS] }, 1));
  for (const options of [{ form: 'bad' }, { songLength: 'bad' }, { variation: -1 }, { variation: 1.5 }, { variation: 1024 }]) assert.throws(() => normalizeOptions(options), RangeError);
});

test('host-clock song plays once, repeats a section, navigates on a bar and releases owned notes', () => {
  const phrases = [], stops = [], active = new Set();
  const session = new ComposerSession({ form: 'song', songLength: 'short', parts: [...PARTS] }, { send: ([s, p]) => {
    const key = `${s & 15}:${p}`;
    if ((s & 240) === 144) active.add(key);
    if ((s & 240) === 128) active.delete(key);
  } }, { onPhrase: p => phrases.push(p), onStop: r => stops.push(r) }, { clock: 'host' });
  session.start(); session.repeatSection(true); session.advance(32);
  assert.equal(session.sectionIndex, 0);
  session.repeatSection(false); session.advance(32);
  assert.equal(session.sectionIndex, 1);
  session.requestSection(4); session.advance(3.6); session.advance(.4);
  assert.equal(session.sectionIndex, 4);
  assert.equal(session.queuedSection, undefined);
  session.advance(32); assert.equal(session.sectionIndex, 5);
  session.advance(32);
  assert.equal(session.running, false);
  assert(stops.includes('song-ended'));
  assert.equal(active.size, 0);
  assert.deepEqual(phrases.map(p => p.section), ['Intro', 'Intro', 'Verse', 'Final chorus', 'Outro']);
  assert.throws(() => session.start(-1), RangeError);
  assert.throws(() => session.requestSection(99), RangeError);
});

test('live Vary, Theme and Fill enter at a bar boundary, preserving the already played material', () => {
  let latest;
  const session = new ComposerSession({ genre: 'pop', seed: 'live-vary' }, { send: () => {} }, { onPhrase: p => latest = p, onRevise: p => latest = p }, { clock: 'host' });
  session.start();
  const firstBar = latest.events.filter(e => e.start < 4);
  session.cue('variation'); session.advance(3.6);
  assert.equal(session.options.variation, 1);
  assert.deepEqual(latest.events.filter(e => e.start < 4), firstBar);
  session.advance(.4); session.cue('theme'); session.advance(3.6);
  assert.equal(session.options.variation, undefined);
  session.advance(.4); session.cue('fill'); session.advance(3.6);
  assert.equal(session.activeCue, 'fill');
  assert.equal(latest.bars[3].transition, 'drum-fill');
  session.stop();
});
