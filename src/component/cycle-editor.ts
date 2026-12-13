import { compileCycle } from '../cycles.js';
import { CYCLE_PARTS, type ComposerOptions, type CyclePart, type CycleRule, type LiveCycles } from '../types.js';
import { emoji, PART_ICONS } from './emoji.js';

const pads: { part: CyclePart; label: string; rule: CycleRule }[] = [
  { part: 'percussion', label: 'Disco', rule: { source: 'bd*4, ~ cp ~ cp, [~ hh]*4' } },
  { part: 'percussion', label: 'Break', rule: { source: 'bd ~ [~ bd] ~, ~ sd ~ <sd [sd sd]>, hh*8?', transform: 'reverse' } },
  { part: 'bass', label: 'Tresillo', rule: { source: '0(3,8)', transform: 'ply' } },
  { part: 'bass', label: 'Offbeat', rule: { source: '[~ 0] [~ 4] [~ 0] [~ <2 4>]' } },
  { part: 'melody', label: 'Echo', rule: { source: '0@2 [2 4] <~ [5 4]>', transform: 'reverse' } },
  { part: 'melody', label: 'Space', rule: { source: 'x ~ x', mode: 'mask', transform: 'thin' } },
];

export const cyclePanel = `
  <details class="more cycles"><summary>Live patterns<span id="cycle-count"></span></summary>
    <div class="more-body">
      <div class="hint">Tap to layer a part. Changes land on the next available bar during play.</div>
      <div class="cycle-pads">${pads.map(({ part, label }, i) =>
        `<button data-pad="${i}" aria-pressed="false">${emoji(PART_ICONS[part])} ${label}</button>`).join('')}</div>
      <div class="control-grid">
        <label class="field">Pattern part<select id="cycle-part"><option value="percussion">Drums</option><option value="bass">Bass</option><option value="melody">Melody</option></select></label>
        <label class="field">Action<select id="cycle-mode"><option value="replace">Play notes</option><option value="mask">Gate existing notes</option></select></label>
      </div>
      <label class="field">One bar<input id="cycle-source" type="text" maxlength="192" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="cycle-guide cycle-status"></label>
      <div id="cycle-guide" class="hint"></div>
      <div class="control-grid">
        <label class="field">Variation<select id="cycle-fx"><option value="">None</option><option value="reverse">Reverse</option><option value="fast">Double</option><option value="ply">Ratchet</option><option value="chunk">Moving ratchet</option><option value="thin">Thin out</option></select></label>
        <label class="field">When<select id="cycle-every"><option value="1">Every bar</option><option value="2">Every 2nd bar</option><option value="4">Every 4th bar</option><option value="8">Every 8th bar</option></select></label>
      </div>
      <div id="cycle-strip" role="img"></div>
      <div class="cycle-actions"><button class="primary" id="cycle-apply">Apply</button><button id="cycle-undo">Undo</button><button id="cycle-clear">Clear part</button></div>
      <div class="hint" role="status" id="cycle-status"></div>
    </div>
  </details>`;

export class CycleEditor {
  private readonly part: HTMLSelectElement;
  private readonly source: HTMLInputElement;
  private readonly mode: HTMLSelectElement;
  private readonly fx: HTMLSelectElement;
  private readonly every: HTMLSelectElement;
  private readonly status: HTMLElement;
  private readonly strip: HTMLElement;
  private readonly history: { part: CyclePart; before?: LiveCycles }[] = [];
  private state!: ComposerOptions;
  private key = '';
  private dirty = false;
  private first = 0;
  private current = -1;
  private committing = false;

  constructor(private root: HTMLElement, private commit: (cycles?: LiveCycles) => void) {
    this.part = root.querySelector('#cycle-part')!;
    this.source = root.querySelector('#cycle-source')!;
    this.mode = root.querySelector('#cycle-mode')!;
    this.fx = root.querySelector('#cycle-fx')!;
    this.every = root.querySelector('#cycle-every')!;
    this.status = root.querySelector('#cycle-status')!;
    this.strip = root.querySelector('#cycle-strip')!;
    this.part.onchange = () => this.load();
    this.source.oninput = () => this.edit();
    this.source.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) this.save(); };
    this.fx.onchange = this.every.onchange = () => this.edit();
    this.mode.onchange = () => {
      if (this.mode.value === 'mask') {
        this.source.value = 'x ~ x';
        if (['ply', 'chunk'].includes(this.fx.value)) this.fx.value = '';
      } else this.source.value = this.example();
      this.edit();
    };
    root.querySelectorAll<HTMLButtonElement>('[data-pad]').forEach(button => {
      button.onclick = () => {
        const pad = pads[Number(button.dataset.pad)];
        this.part.value = pad.part;
        this.replace(pad.rule);
      };
    });
    root.querySelector<HTMLButtonElement>('#cycle-apply')!.onclick = () => this.save();
    root.querySelector<HTMLButtonElement>('#cycle-clear')!.onclick = () => this.replace();
    root.querySelector<HTMLButtonElement>('#cycle-undo')!.onclick = () => {
      const last = this.history.pop();
      if (!last) return;
      this.part.value = last.part;
      this.publish(last.before);
    };
  }

  private get lane() { return this.part.value as CyclePart; }
  private example() { return pads.find(p => p.part === this.lane)!.rule.source; }
  private rule(): CycleRule {
    return {
      source: this.source.value.trim(),
      ...(this.mode.value === 'mask' ? { mode: 'mask' } : {}),
      ...(this.fx.value ? { transform: this.fx.value as CycleRule['transform'], every: Number(this.every.value) as CycleRule['every'] } : {}),
    };
  }

  sync(state: ComposerOptions, first: number, current: number) {
    const key = JSON.stringify(state.cycles ?? {});
    const redraw = first !== this.first || this.state?.seed !== state.seed || this.state?.parts.includes(this.lane) !== state.parts.includes(this.lane);
    this.first = first;
    this.state = state;
    if (key !== this.key) {
      if (!this.committing) {
        this.history.length = 0;
        if (state.cycles) this.part.value = CYCLE_PARTS.find(p => state.cycles?.[p])!;
      }
      this.key = key;
      this.load();
    } else if (redraw) this.preview();
    this.strip.children[this.current]?.classList.remove('now');
    this.current = current;
    this.strip.children[current]?.classList.add('now');
  }

  private load() {
    const current = this.state.cycles?.[this.lane];
    this.source.value = current?.source ?? this.example();
    this.mode.value = current?.mode ?? 'replace';
    this.fx.value = current?.transform ?? '';
    this.every.value = String(current?.every ?? 4);
    this.dirty = false;
    const active = CYCLE_PARTS.filter(part => this.state.cycles?.[part]);
    this.root.querySelector('#cycle-count')!.textContent = active.length ? ' · ' + active.join(' + ') : '';
    this.root.querySelector<HTMLButtonElement>('#cycle-undo')!.disabled = !this.history.length;
    this.root.querySelector<HTMLButtonElement>('#cycle-clear')!.disabled = !current;
    this.root.querySelectorAll<HTMLButtonElement>('[data-pad]').forEach((button, i) => {
      const { rule, part } = pads[i];
      const selected = this.state.cycles?.[part];
      button.setAttribute('aria-pressed', String(selected?.source === rule.source && selected.mode === rule.mode &&
        selected.transform === rule.transform && (selected.every ?? 4) === 4));
    });
    this.preview();
  }

  private edit() { this.dirty = true; this.preview(); }

  private preview() {
    const mask = this.mode.value === 'mask';
    this.every.disabled = !this.fx.value;
    for (const opt of this.fx.options) if (['ply', 'chunk'].includes(opt.value)) opt.disabled = mask;
    const guide = mask ? 'x passes attacks' : this.lane === 'percussion' ? 'bd kick · sd snare · hh hat · cp clap · comma stacks lines'
      : this.lane === 'bass' ? '0 chord bass · 1–6 steps above the root' : '0–6 scale steps · strong notes follow the chord';
    this.root.querySelector('#cycle-guide')!.textContent = guide + ' · ~ rest · [ ] subdivide · < > alternate · * repeat · ? chance';
    this.strip.replaceChildren();
    try {
      const query = compileCycle(this.lane, this.rule());
      const counts: number[] = [];
      for (let i = 0; i < 8; i++) {
        const notes = query(this.first + i, this.state.seed);
        const bar = document.createElement('div');
        if (i === this.current) bar.className = 'now';
        counts.push(notes.length);
        for (const note of notes) {
          const marker = document.createElement('i');
          marker.style.left = note.start * 100 + '%';
          marker.style.width = (note.end - note.start) * 96 + '%';
          marker.style.bottom = (mask ? 35 : this.lane !== 'percussion' ? Number(note.value) * 12 :
            note.value === 'bd' ? 6 : ['hh','oh','ride'].includes(note.value) ? 68 : 37) + '%';
          bar.append(marker);
        }
        this.strip.append(bar);
      }
      this.strip.setAttribute('aria-label', 'Eight bars, slots per bar ' + counts.join(', '));
      this.source.removeAttribute('aria-invalid');
      this.status.classList.remove('error');
      const flag = this.dirty ? 'Draft' : this.state.cycles?.[this.lane] ? 'Selected' : 'Example';
      this.status.textContent = flag + ' · Bars ' + (this.first + 1) + '–' + (this.first + 8) + ' before arrangement' +
        (this.state.parts.includes(this.lane) ? '. Endings take priority.' : '. This part is muted.');
      return true;
    } catch (error) {
      this.strip.setAttribute('aria-label', 'Invalid pattern');
      this.source.setAttribute('aria-invalid', 'true');
      this.status.classList.add('error');
      this.status.textContent = (error as Error).message + '. Current music unchanged.';
      return false;
    }
  }

  private save() { if (this.preview()) this.replace(this.rule()); }

  private publish(cycles?: LiveCycles) {
    this.committing = true;
    try { this.commit(cycles); }
    finally { this.committing = false; }
  }

  private replace(rule?: CycleRule) {
    const before = this.state.cycles;
    const after = { ...before };
    if (rule) after[this.lane] = rule;
    else delete after[this.lane];
    if (JSON.stringify(after) === this.key) { this.load(); return; }
    this.history.push({ part: this.lane, before });
    if (this.history.length > 16) this.history.shift();
    this.publish(Object.keys(after).length ? after : undefined);
  }
}
