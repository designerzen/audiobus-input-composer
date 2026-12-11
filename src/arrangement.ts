import type { Section } from './genres.js';
import type { ComposerOptions, SongLength } from './types.js';

export interface SongSection extends Section { id: string; bars: 8 }
const intro: Section = { name: 'Intro', role: 'establish', energy: -.24, parts: ['bass', 'harmony', 'percussion', 'pad'] };
const verse: Section = { name: 'Verse', role: 'establish', energy: -.08, parts: ['melody', 'bass', 'harmony', 'percussion', 'answer'] };
const build: Section = { name: 'Build', role: 'develop', energy: .08, parts: ['melody', 'bass', 'harmony', 'percussion', 'arp'] };
const chorus: Section = { name: 'Chorus', role: 'return', energy: .17 };
const bridge: Section = { name: 'Bridge', role: 'contrast', energy: -.18, parts: ['melody', 'harmony', 'pad', 'answer'] };
const outro: Section = { name: 'Outro', role: 'return', energy: -.28, parts: ['melody', 'bass', 'harmony', 'pad'] };
const FORMS: Record<SongLength, readonly Section[]> = {
  short: [intro, verse, chorus, bridge, { ...chorus, name: 'Final chorus' }, outro],
  standard: [intro, { ...verse, name: 'Verse 1' }, build, chorus, { ...verse, name: 'Verse 2' }, build, chorus, bridge, { ...chorus, name: 'Final chorus', energy: .24 }, outro],
  long: [intro, { ...verse, name: 'Verse 1' }, { ...verse, name: 'Verse 1 · answer', role: 'develop' }, build, chorus, { ...chorus, name: 'Chorus · extension' }, { ...verse, name: 'Verse 2' }, build, chorus, { ...chorus, name: 'Chorus · extension' }, { ...bridge, name: 'Break' }, bridge, { ...chorus, name: 'Final chorus', energy: .24 }, outro],
};

/** A fresh, editable description; one section currently equals one eight-bar phrase. */
export function songPlan(length: SongLength = 'standard'): SongSection[] {
  if (!Object.hasOwn(FORMS, length)) throw new RangeError('Unknown song length');
  return FORMS[length].map((section, index) => ({ ...section, ...(section.parts ? { parts: [...section.parts] } : {}), id: `section-${index}`, bars: 8 }));
}

export function arrangementSection(options: ComposerOptions, index: number, fallback: readonly Section[]): Section {
  if (options.form !== 'song') return fallback[index % fallback.length];
  const plan = songPlan(options.songLength);
  return plan[Math.min(index, plan.length - 1)];
}
