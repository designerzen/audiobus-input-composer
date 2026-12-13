import type { GenreProfile, Section } from './genres.js';
import type { Genre } from './types.js';

// A profile describes playable MIDI gestures. Dots are rests and dashes sustain the preceding attack.
const dance: Section[] = [
  { name: 'Groove', role: 'establish' }, { name: 'Build', role: 'develop', energy: .08 },
  { name: 'Break', role: 'contrast', parts: ['melody', 'harmony', 'pad', 'answer'], energy: -.22 },
  { name: 'Drop', role: 'return', energy: .18 },
];
const band: Section[] = [
  { name: 'Verse', role: 'establish' }, { name: 'Chorus', role: 'return', energy: .12 },
  { name: 'Bridge', role: 'contrast', energy: -.15 }, { name: 'Reprise', role: 'return', energy: .18 },
];
const four = 'X...x...x...x...', backbeat = '....X.......X...', offbeat = '..x...x...x...x.';
const shaker = 'xgxgxgxgxgxgxgxg';

export const extraProfiles = {
  disco: {
    label: 'Disco', tempo: [112, 124], grid: 16, swing8: 0, swing16: .012, modes: ['major', 'dorian', 'minor', 'mixolydian'],
    harmony: 'loop', loops: [[0, 5, 1, 4], [0, 3, 1, 4], [0, 6, 3, 0]], reharm: .2, ext: [1, 1], cadence: 'functional',
    bass: { low: 'R---5---R---5---', mid: 'R-8-R-8-5-8-R-8-', high: 'R.8.R58.5.8.R58A' },
    comp: { low: '..S.......S.....', mid: '..S..S....S..S..', high: '.SS..SS..SS..SS.' }, voicing: 'shell',
    drums: { low: { 36: four, 42: offbeat }, mid: { 36: four, 38: backbeat, 46: offbeat },
      high: { 36: four, 38: backbeat, 46: offbeat, 70: shaker, 39: backbeat } },
    feel: { accent: .5, jitter: .005, parts: { bass: -.009 }, drums: { 38: .012 } },
    melody: { density: .8, gate: .82, register: 1 }, form: dance, programs: { melody: 62, bass: 33, harmony: 28 },
  },
  'neo-soul': {
    label: 'Neo-soul', tempo: [68, 88], grid: 16, swing8: .055, swing16: .068, modes: ['dorian', 'minor', 'major', 'mixolydian'],
    harmony: 'jazz', reharm: .68, ext: [1, 2], cadence: 'functional',
    bass: { low: 'R----------.5-..', mid: 'R----..5..R---.A', high: 'R---.3.5..8-.5.A' },
    comp: { low: 'C---------......', mid: 'C----..S..C---..', high: 'C--..S.C--.S..S.' }, voicing: 'full',
    drums: { low: { 36: 'X.........x.....', 37: backbeat }, mid: { 36: 'X......x..x.....', 38: backbeat, 42: 'x.o.x.o.x.o.x.og' },
      high: { 36: 'X..g...x..x...x.', 38: '....X..g....X..g', 42: 'xgogx.o.xgogx.og' } },
    feel: { accent: .75, jitter: .013, parts: { melody: .028, harmony: .036 }, drums: { 38: .043, 36: -.01 } },
    melody: { density: .76, gate: 1.05, register: -1, rest: [3] }, form: band, programs: { melody: 65, bass: 35, harmony: 4 },
  },
  reggaeton: {
    label: 'Reggaeton', tempo: [88, 104], grid: 16, swing8: 0, swing16: .01, modes: ['minor', 'major', 'phrygian', 'dorian'],
    harmony: 'loop', loops: [[0, 5, 2, 6], [0, 6, 5, 6], [0, 3, 5, 4]], reharm: .08, ext: [0, 1], cadence: 'loop',
    bass: { low: 'R-----..R-----..', mid: 'R----.5.R----.5.', high: 'R--.8.5.R--.8.5A' },
    comp: { low: 'C------.........', mid: 'S..S..S.S..S..S.', high: 'A..A..A.S..A..AS' }, voicing: 'full',
    drums: { low: { 36: four, 37: '...X..x....X..x.' }, mid: { 36: four, 38: '...X..x....X..x.', 42: offbeat },
      high: { 36: four, 38: '...X..x....X..x.', 70: shaker, 37: '.......g.......g' } },
    feel: { accent: .62, jitter: .004, drums: { 38: .009 } }, melody: { density: .82, gate: .75, register: 0 },
    form: band, programs: { melody: 80, bass: 38, harmony: 24 },
  },
  amapiano: {
    label: 'Amapiano', tempo: [108, 116], grid: 16, swing8: .018, swing16: .055, modes: ['dorian', 'minor', 'major'],
    harmony: 'loop', loops: [[0, 3, 0, 4], [0, 5, 1, 4], [0, 6, 3, 3]], reharm: .25, ext: [1, 2], cadence: 'loop',
    bass: { low: 'R-----........5.', mid: 'R-....5..8-..R.5', high: 'R..8..5..8.5.R8A' },
    comp: { low: 'C---------------', mid: 'C------...S...S.', high: 'C---..S..S..C--.' }, voicing: 'full',
    drums: { low: { 36: four, 70: 'x.o.x.o.x.o.x.o.' }, mid: { 36: four, 70: shaker, 46: offbeat, 37: '...x...g..x.....' },
      high: { 36: four, 70: shaker, 46: offbeat, 37: '...x...g..x...g.', 39: backbeat } },
    feel: { accent: .52, jitter: .009, parts: { bass: .018 }, drums: { 70: -.008 } },
    melody: { density: .62, gate: .86, register: 0, rest: [1, 5] }, form: dance, programs: { melody: 73, bass: 38, harmony: 4 },
  },
  dub: {
    label: 'Dub', tempo: [68, 82], grid: 16, swing8: .035, swing16: .035, modes: ['minor', 'dorian', 'mixolydian', 'major'],
    harmony: 'loop', loops: [[0, 3], [0, 6], [0, 0, 3, 4]], reharm: 0, ext: [0, 1], cadence: 'loop',
    bass: { low: 'R-------..5---..', mid: 'R-----5...R--.8.', high: 'R--.3.5...R-5.8.' },
    comp: { low: '......S.......S.', mid: '..S...S.......S.', high: '..S...S...S...S.' }, voicing: 'shell',
    drums: { low: { 36: '........X.......', 37: '........X.......' }, mid: { 36: '........X.......', 37: '........X.......', 42: offbeat },
      high: { 36: '........X.....x.', 37: '....g...X......g', 42: 'o.x.o.x.o.x.o.x.' } },
    feel: { accent: .7, jitter: .009, parts: { bass: .026, harmony: .014 } },
    melody: { density: .56, gate: .95, register: 0, rest: [1, 3, 5] },
    form: [band[0], { name: 'Space', role: 'develop', parts: ['bass', 'percussion', 'pad'] }, band[2], band[3]],
    programs: { melody: 56, bass: 33, harmony: 16 },
  },
  trance: {
    label: 'Trance', tempo: [132, 144], grid: 16, swing8: 0, swing16: 0, modes: ['minor', 'major', 'lydian', 'dorian'],
    harmony: 'loop', loops: [[0, 5, 2, 6], [0, 3, 5, 4], [5, 3, 0, 4]], reharm: 0, ext: [0, 1], cadence: 'loop',
    bass: { low: '..R-..R-..R-..R-', mid: '.RRR.RRR.RRR.RRR', high: '.R8R.R8R.R8R.R8R' },
    comp: { low: 'C---------------', mid: 'A-AA..AAA-AA..AA', high: 'AAA.AAA.AAA.AAAA' }, voicing: 'full',
    drums: { low: { 36: four }, mid: { 36: four, 39: backbeat, 46: offbeat },
      high: { 36: four, 39: backbeat, 46: offbeat, 42: 'xg.gxg.gxg.gxg.g' } },
    feel: { accent: .28, jitter: 0 }, melody: { density: .72, gate: 1.08, register: 2 },
    form: dance, programs: { melody: 81, bass: 38, harmony: 88 },
  },
  'post-rock': {
    label: 'Post-rock', tempo: [74, 102], grid: 16, swing8: 0, swing16: 0, modes: ['major', 'minor', 'lydian', 'mixolydian'],
    harmony: 'loop', loops: [[0, 0, 3, 3], [0, 4, 5, 3], [5, 3, 0, 0]], reharm: .04, ext: [0, 1], cadence: 'loop',
    bass: { low: 'R---------------', mid: 'R-------5---R---', high: 'R-R-R-R-5-5-R-R-' },
    comp: { low: 'A---A---A---A---', mid: 'A-A-A-A-A-A-A-A-', high: 'P-P-P-P-P-P-P-P-' }, voicing: 'power',
    drums: { low: { 51: 'X.......o.......' }, mid: { 36: 'X.....x.........', 38: '........X.......', 51: 'x...x...x...x...' },
      high: { 36: 'X..x..x.X..x..x.', 38: backbeat, 51: 'X.x.x.x.X.x.x.x.' } },
    feel: { accent: .8, jitter: .011, parts: { melody: .018 } }, melody: { density: .62, gate: 1.16, register: 1 },
    form: [{ name: 'Still', role: 'establish', energy: -.2 }, dance[1], { name: 'Crest', role: 'contrast', energy: .28 }, { name: 'Afterglow', role: 'return', energy: -.14 }],
    programs: { melody: 27, bass: 33, harmony: 29 },
  },
  idm: {
    label: 'IDM / glitch', tempo: [104, 144], grid: 16, swing8: 0, swing16: .018, modes: [],
    harmony: 'lr-walk', reharm: .2, ext: [0, 2], cadence: 'loop',
    bass: { low: 'R------....5....', mid: 'R--..8...5-.R..A', high: 'R.8..5.R.8..R.5A' },
    comp: { low: 'A.....A....A....', mid: 'A..S.A..A.S..A..', high: 'AS.A.AS..AS.A..S' }, voicing: 'shell',
    drums: { low: { 36: 'X.........x.....', 37: '.....x.......x..' }, mid: { 36: 'X....x....x...g.', 37: '...g....X....x..', 42: 'x..o.gx..ox.g.x.' },
      high: { 36: 'X..g.x....x...g.', 38: '....x..g....X..g', 42: 'x.r..ox..rx.g.x.', 37: '.x...g..x....o..' } },
    feel: { accent: .42, jitter: .003 }, melody: { density: .85, gate: .52, register: 2 },
    form: dance, programs: { melody: 10, bass: 39, harmony: 11 },
  },
} satisfies Partial<Record<Genre, GenreProfile>>;
