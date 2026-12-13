import type { EmotionFamily, Part, PerformanceCue } from '../types.js';

export const EMOTION_ICONS: Record<EmotionFamily, string> = {
  joy: '😊', trust: '🤝', fear: '😨', surprise: '😮', sadness: '😢', disgust: '🤢', anger: '😠', anticipation: '👀',
};
export const CUE_ICONS: Record<PerformanceCue, string> = {
  crescendo: '📈', breakdown: '🌙', bridge: '🌉', drop: '💥', 'key-change': '🔑', resolve: '🏁', fill: '🥁', variation: '🎲', theme: '🎵',
};
export const PART_ICONS: Record<Part, string> = {
  melody: '🎹', bass: '🎸', harmony: '🎼', percussion: '🥁', pad: '☁', arp: '✨', answer: '💬',
};
const OPTION_ICONS: Record<string, string> = {
  ...EMOTION_ICONS, ...CUE_ICONS, ...PART_ICONS,
  motif: '🎵', markov: '🔀', life: '🌱', evolution: '🧬', grammar: '🌿', euclidean: '🔄', torus: '🌀',
  phase: '🌀', mirror: '🔁', additive: '🌱', sieve: '🎛', 'thue-morse': '🔀', logistic: '📈',
  disco: '🕺', 'neo-soul': '🎹', reggaeton: '💃', amapiano: '🥁', dub: '🔊', trance: '✨', 'post-rock': '🎸', idm: '🧬',
  pop: '🎤', house: '🏠', techno: '🤖', 'boom-bap': '📻', trap: '🥁', jazz: '🎷', bossa: '🌴', reggae: '☀', rock: '🎸',
  galant: '🎻', minimal: '💧', ambient: '☁', chiptune: '👾', dnb: '⚡', funk: '🕺', afrobeat: '🌍', waltz: '💃', synthwave: '🌆', latin: '🌶', garage: '🔊',
  auto: '🧭', major: '☀', minor: '🌙', dorian: '🌿', mixolydian: '🌅', lydian: '✨', phrygian: '🔥', 'harmonic-minor': '🎻', locrian: '🌑',
  straight: '📏', swung: '🎷', pocket: '🛋', shuffled: '🔀', halftime: '🌙', doubletime: '⚡', syncopated: '💃', polyrhythm: '🔄', human: '🖐',
  groove: '🥁', dramatic: '🎭', classical: '🎻', electronic: '🤖',
  blend: '🎨', 'rhythm-swap': '🥁', 'harmony-swap': '🎼', alternate: '🔀', split: '✂', pipeline: '🔗', counterpoint: '💬',
};

/** Decorative only: keep meaningful text and accessible names alongside every icon. */
export const emoji = (glyph: string, extraClass = ''): string => `<span class="emoji ${extraClass}" aria-hidden="true">${glyph}</span>`;
export const optionLabel = (value: string, label: string): string => `${OPTION_ICONS[value] ?? '🎛'} ${label}`;

const fonts = new WeakMap<Document, Promise<boolean>>();
/** FontFace belongs to the document, since @font-face inside Shadow DOM is not portable. */
export function loadEmojiFont(doc: Document): Promise<boolean> {
  let loading = fonts.get(doc);
  if (!loading) {
    loading = (async () => {
      try {
        const face = new FontFace('Composer Noto Emoji', `url("${new URL('./fonts/noto-emoji.woff2', import.meta.url).href}")`, { weight: '400', display: 'swap' });
        doc.fonts.add(face);
        await face.load();
        return true;
      } catch { return false; } // Platform emoji remain available offline if an embed omits the font asset.
    })();
    fonts.set(doc, loading);
  }
  return loading;
}
