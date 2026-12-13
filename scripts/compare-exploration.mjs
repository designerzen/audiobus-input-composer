// Run after pnpm build:lib. Compare matched arrangements, using the same seed for each trio.
import assert from 'node:assert/strict';
import { compose, GENRES, PARTS, scoreMetrics, validateEvents } from '../dist/index.js';

const results = [0, .5, 1].map(exploration => ({ exploration, count: 0, repetition: 0, chordTones: 0, leadAttacks: 0 }));
for (const genre of GENRES) {
  for (const algorithm of ['phase', 'mirror', 'additive', 'sieve', 'thue-morse', 'logistic']) {
    let reference;
    for (const row of results) {
      const score = compose({ form: 'song', songLength: 'short', parts: [...PARTS], genre, algorithm,
        seed: genre + '-' + algorithm, exploration: row.exploration });
      validateEvents(score.events);
      const chords = score.phrases.flatMap(p => p.bars.map(b => b.chord));
      reference ??= chords;
      assert.deepEqual(chords, reference, genre + ' / ' + algorithm);
      const metrics = scoreMetrics(score);
      row.count++;
      row.repetition += metrics.repetition;
      row.chordTones += metrics.chordTones;
      row.leadAttacks += metrics.density.melody;
    }
  }
}
console.table(results.map(({ exploration, count, repetition, chordTones, leadAttacks }) => ({
  exploration, songs: count, repetition: (repetition / count).toFixed(3),
  chordTones: (chordTones / count).toFixed(3), leadAttacksPerBar: (leadAttacks / count).toFixed(3),
})));
