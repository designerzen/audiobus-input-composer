import { test, expect } from '@playwright/test';

test('steering stays reachable on a phone and tablet, with stable pads and shareable experiments', async ({ page }) => {
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  const explore = composer.getByRole('slider', { name: 'Explore', exact: true });
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await composer.evaluate(el => {
      const root = el.shadowRoot!;
      const controls = [...root.querySelectorAll('.cue, #tap, #start, .steering input, .main-selects select')];
      return { overflow: document.documentElement.scrollWidth - innerWidth,
        height: Math.min(...controls.map(c => c.getBoundingClientRect().height)),
        bottom: root.querySelector('#tap')!.getBoundingClientRect().bottom,
        clipped: [...root.querySelectorAll('.cue-name')].some(c => c.scrollWidth > c.clientWidth + 1) };
    });
    expect(layout.overflow, String(width)).toBeLessThanOrEqual(0);
    expect(layout.height).toBeGreaterThanOrEqual(44);
    expect(layout.bottom).toBeLessThanOrEqual(844);
    expect(layout.clipped, String(width)).toBe(false);
    const pad = composer.locator('[data-cue="breakdown"]');
    const before = await pad.boundingBox();
    await pad.click();
    expect((await pad.boundingBox())?.y).toBe(before?.y);
    await composer.locator('#perf-clear').click();
  }
  const generator = composer.getByRole('combobox', { name: 'Generator', exact: true });
  await expect(generator.locator('optgroup[label=Experimental] option')).toHaveCount(6);
  await generator.selectOption('sieve');
  await expect(generator).toHaveAccessibleDescription(/cycles of three and five/);
  await explore.fill('0.92');
  await expect(page).toHaveURL(/exploration=0.92/);
  await page.reload();
  await expect(generator).toHaveValue('sieve');
  await expect(explore).toHaveValue('0.92');
  await explore.fill('0.5');
  await expect(page).not.toHaveURL(/exploration=/);
  const arrangement = composer.getByRole('combobox', { name: 'Arrangement', exact: true });
  await arrangement.selectOption('song');
  expect(await composer.evaluate((el: any) => el.score.phrases.length)).toBe(10);
  await arrangement.selectOption('loop');
  await composer.evaluate((el: any) => el.setOutput({ send() {} }));
  await composer.locator('#start').click();
  expect(await composer.evaluate((el: any) => el.score.options.form ?? 'loop')).toBe('loop');
  await composer.locator('#stop').click();
});

test('a captured finger drag can cross petals without scrolling the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'Touch device');
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  const points = await composer.evaluate(el => {
    const root = el.shadowRoot!;
    return ['anger', 'trust'].map(family => {
      const path = root.querySelector('path[data-family="' + family + '"]')!;
      const rect = path.getBoundingClientRect();
      for (let y = Math.ceil(rect.top); y < rect.bottom; y++) {
        for (let x = Math.ceil(rect.left); x < rect.right; x++) {
          if ([-2, 0, 2].every(d => root.elementFromPoint(x + d, y + d) === path)) return { x, y };
        }
      }
      throw Error('No touch point for ' + family);
    });
  });
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]] });
  await expect(composer.getByLabel('Emotion family')).toHaveValue('anger');
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [points[1]] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(composer.getByLabel('Emotion family')).toHaveValue('trust');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await composer.locator('[data-cue="fill"]').tap();
  await expect(composer.locator('#perf-status')).toContainText('Fill armed');
});

test('emotion star fills its panel and bundled Noto icons preserve accessible steering', async ({ page }) => {
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await expect(composer.locator('.emotion-star path[data-family]')).toHaveCount(32);
  const layout = await composer.evaluate(async el => {
    await document.fonts.load('20px "Composer Noto Emoji"', '😊🎲🥁');
    const root = el.shadowRoot!;
    const svg = root.querySelector('.emotion-star')!;
    const wrap = root.querySelector('.wheel-wrap')!;
    const bounds = svg.getBoundingClientRect(), container = wrap.getBoundingClientRect();
    return { width: bounds.width, container: container.width, maxWidth: getComputedStyle(svg).maxWidth,
      viewBox: svg.getAttribute('viewBox'),
      font: document.fonts.check('20px "Composer Noto Emoji"', '😊🎲🥁'),
      loaded: [...document.fonts].some(f => f.family.replaceAll('"', '') === 'Composer Noto Emoji' && f.status === 'loaded') };
  });
  expect(layout.width).toBeGreaterThan(layout.container * .97);
  expect(layout.maxWidth).toBe('none');
  expect(layout.viewBox).toBe('24.5 39.9 268.5 268.5');
  expect(layout.font).toBe(true); expect(layout.loaded, JSON.stringify(layout)).toBe(true);
  await expect(composer.getByRole('button', { name: /Vary/ })).toBeVisible();
  await expect(composer.locator('[data-cue="variation"] .emoji')).toHaveText('🎲');
  await composer.getByLabel('Emotion family').selectOption('anger');
  await expect(composer.locator('#emotion-icon')).toHaveText('😠');
  await expect(composer.locator('[name=emotion] option[value=anger]')).toHaveText('😠 Anger');
  await composer.getByRole('button', { name: /Vary/ }).click();
  await expect(composer.locator('#perf-status')).toContainText('Vary armed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('full song controls launch sections, vary live, preserve presets and export the complete song', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await composer.getByRole('combobox', { name: 'Arrangement', exact: true }).selectOption('song');
  await composer.getByRole('combobox', { name: 'Song length', exact: true }).selectOption('short');
  await composer.getByRole('combobox', { name: 'Band', exact: true }).selectOption('full');
  await expect(composer.locator('#song-map button')).toHaveCount(6);
  await expect(composer.getByLabel('Pad', { exact: true })).toBeChecked();
  await expect(composer.getByLabel('Arp', { exact: true })).toBeChecked();
  await composer.getByLabel('Answer', { exact: true }).uncheck();
  await expect(composer.getByRole('combobox', { name: 'Band', exact: true })).toHaveValue('layered');
  await composer.getByLabel('Harmony', { exact: true }).uncheck();
  await expect(composer.getByRole('combobox', { name: 'Band', exact: true })).toHaveValue('custom');
  await page.reload();
  await expect(composer.getByRole('combobox', { name: 'Arrangement', exact: true })).toHaveValue('song');
  await expect(composer.getByRole('combobox', { name: 'Song length', exact: true })).toHaveValue('short');
  await expect(composer.getByLabel('Answer', { exact: true })).not.toBeChecked();
  await page.evaluate(() => {
    const el = document.querySelector('audiobus-composer') as any;
    el.hostClock = true; el.setOutput({ label: 'Test', send: () => {} });
  });
  await composer.locator('[data-section="2"]').click();
  await expect(composer.locator('#song-position')).toContainText('Chorus');
  await composer.getByRole('button', { name: 'Repeat section', exact: true }).click();
  await page.evaluate(() => (document.querySelector('audiobus-composer') as any).advance(32));
  await expect(composer.locator('[data-section="2"]')).toHaveAttribute('aria-current', 'step');
  await composer.locator('[data-cue="variation"]').click();
  await page.evaluate(() => (document.querySelector('audiobus-composer') as any).advance(3.6));
  await expect(page).toHaveURL(/variation=1/);
  await composer.locator('[data-section="5"]').click();
  await page.evaluate(() => {
    const el = document.querySelector('audiobus-composer') as any;
    el.advance(.4); el.advance(3.6); el.advance(.4);
  });
  await expect(composer.locator('#song-position')).toContainText('Outro');
  await composer.getByRole('button', { name: 'Repeat section', exact: true }).click();
  await page.evaluate(() => (document.querySelector('audiobus-composer') as any).advance(32));
  await expect(composer.locator('#applied')).toContainText('Song complete');
  const downloaded = page.waitForEvent('download');
  await composer.getByRole('button', { name: 'Save score', exact: true }).click();
  const download = await downloaded;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = []; for await (const chunk of stream!) chunks.push(chunk);
  const score = JSON.parse(Buffer.concat(chunks).toString());
  expect(score.phrases).toHaveLength(6); expect(score.length).toBe(192);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('component renders the source star and responds to controls without starting notes', async ({ page }, testInfo) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await expect(composer.getByRole('button', { name: 'Start composing' })).toBeVisible();
  await expect(composer.locator('path[data-family]')).toHaveCount(32);
  await page.screenshot({ path: testInfo.outputPath('composer.png'), fullPage: true });
  await composer.getByLabel('Emotion family').selectOption('sadness');
  await expect(composer.locator('#emotion-label')).toHaveText('Sadness');
  await expect(composer.getByRole('button', { name: 'Stop', exact: true })).toBeDisabled();
  await composer.getByText('Theme & harmony').click();
  for (const algorithm of ['markov', 'life', 'evolution', 'grammar', 'euclidean', 'torus']) {
    await composer.getByLabel('Generator').selectOption(algorithm);
    await expect(composer.locator('.chord')).toHaveCount(8);
    expect(await composer.locator('.roll rect').count()).toBeGreaterThan(0);
  }
  const path = composer.locator('path[tabindex="0"]'); await path.focus(); await page.keyboard.press('ArrowRight');
  await expect(composer.getByLabel('Emotion family')).toHaveValue('disgust');
  expect(errors).toEqual([]);
});

test('selected expression waits for the next phrase and stop releases AudioBus notes', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const el = document.querySelector('audiobus-composer') as any;
    (window as any).sent = [];
    el.peer = { sendMidi: (bytes: number[]) => (window as any).sent.push([...bytes]) };
  });
  const composer = page.locator('audiobus-composer');
  await composer.getByRole('button', { name: 'Start composing' }).click();
  await expect(composer.locator('#live-label')).toHaveText('Composing live');
  await composer.getByLabel('Emotion family').selectOption('fear');
  await expect(composer.locator('#applied')).toContainText('Selected changes apply next phrase');
  await composer.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(composer.locator('#live-label')).toHaveText('Ready to compose');
  const balance = await page.evaluate(() => {
    const active = new Set(); const sent = (window as any).sent as number[][];
    for (const [s, p] of sent) { const key = `${s & 15}:${p}`; if ((s & 240) === 144) active.add(key); else if ((s & 240) === 128) active.delete(key); }
    return { active: active.size, count: sent.length };
  });
  expect(balance.count).toBeGreaterThan(0); expect(balance.active).toBe(0);
});

test('MIDI download, browser audition, reconnect and mobile containment work', async ({ page }) => {
  await page.goto('/'); const composer = page.locator('audiobus-composer');
  const downloadPromise = page.waitForEvent('download');
  await composer.getByRole('button', { name: 'Export MIDI' }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('composition.mid');
  await composer.getByRole('button', { name: 'Start composing' }).click();
  await expect(composer.locator('#live-label')).toHaveText('Composing live');
  await page.evaluate(() => { const el = document.querySelector('audiobus-composer')!; el.remove(); document.querySelector('main')!.append(el); });
  await expect(composer.locator('#live-label')).toHaveText('Ready to compose');
  await composer.getByRole('button', { name: 'Start composing' }).click();
  await expect(composer.locator('#live-label')).toHaveText('Composing live');
  await composer.getByRole('button', { name: 'Stop', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('deployed standalone component modules can be embedded without the demo bundle', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const library = await import(/* @vite-ignore */ './library/index.js');
    const score = library.compose({ seed: 'standalone', bars: 8 });
    const component = await import(/* @vite-ignore */ './library/component/index.js');
    component.defineComposer();
    return { events: score.events.length, registered: !!customElements.get('audiobus-composer') };
  });
  expect(result.events).toBeGreaterThan(0); expect(result.registered).toBe(true);
});

test('hosted integration keeps graph output and transport ownership when its panel moves', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const element = document.querySelector('audiobus-composer') as any;
    (window as any).hostNotes = [];
    element.hostClock = true;
    element.setOutput({ label: 'Graph chain', send: (bytes: number[]) => (window as any).hostNotes.push([...bytes]) });
    element.configure({ tempo: 90, emotion: 'anticipation' });
    await element.start();
  });
  const composer = page.locator('audiobus-composer');
  await expect(composer.getByRole('button', { name: 'Start composing' })).toBeHidden();
  await expect(composer.getByLabel('Output', { exact: true })).toBeHidden();
  await expect(composer.getByLabel('Tempo / BPM')).toBeDisabled();
  await composer.getByLabel('Emotion family').selectOption('fear');
  await expect(composer.locator('#applied')).toContainText('Selected changes apply next phrase');
  const result = await page.evaluate(() => {
    const element = document.querySelector('audiobus-composer') as any;
    const parent = element.parentElement;
    element.remove();
    const playingWhileDetached = element.playing;
    element.advance(32.25);
    parent.append(element);
    const score = element.score;
    element.stop();
    const active = new Set();
    for (const [status, pitch] of (window as any).hostNotes as number[][]) {
      const key = `${status & 15}:${pitch}`;
      if ((status & 240) === 144) active.add(key);
      else if ((status & 240) === 128) active.delete(key);
    }
    return { playingWhileDetached, emotion: score.options.emotion, notes: (window as any).hostNotes.length, active: active.size };
  });
  expect(result.playingWhileDetached).toBe(true);
  expect(result.emotion).toBe('fear');
  expect(result.notes).toBeGreaterThan(0);
  expect(result.active).toBe(0);
});

test('every genre renders a phrase, suggests its tempo and names its idiom', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  const genres = await composer.getByLabel('Genre').locator('option').evaluateAll(options => options.map(o => [(o as HTMLOptionElement).value, o.textContent?.replace(/^\S+\s+/, '')]));
  expect(genres.length).toBe(28);
  for (const [value, label] of genres) {
    await composer.getByLabel('Genre').selectOption(value!);
    await expect(composer.locator('#score-meta')).toContainText(label!);
    await expect(composer.locator('.chord')).toHaveCount(8);
    await expect(composer.locator('.tension-target')).toHaveCount(8);
  }
  await composer.getByLabel('Genre').selectOption('jazz');
  await expect(composer.getByLabel('Tempo / BPM')).toHaveValue('160');
  expect(errors).toEqual([]);
});

test('energy changes while playing enter at the next bar, not the next phrase', async ({ page }) => {
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await page.evaluate(() => { (document.querySelector('audiobus-composer') as any).setOutput({ label: 'Test', send: () => {} }); });
  await composer.getByRole('button', { name: 'Start composing' }).click();
  await composer.getByLabel('Energy', { exact: true }).fill('0.95');
  await expect(composer.locator('#applied')).toContainText('enter at the next bar');
  await composer.getByRole('button', { name: 'Stop', exact: true }).click();
});

test('the page link holds the settings, so a shared link reproduces them', async ({ page }) => {
  await page.goto('/#genre=jazz&energy=0.8&seed=shared');
  const composer = page.locator('audiobus-composer');
  await expect(composer.getByLabel('Genre')).toHaveValue('jazz');
  await expect(composer.locator('[name="seed"]')).toHaveValue('shared');
  await composer.getByLabel('Emotion family').selectOption('trust');
  await expect(page).toHaveURL(/emotion=trust/);
  await expect(page).toHaveURL(/genre=jazz/);
  await page.goto('/#genre=nonsense'); await page.reload();
  await expect(composer.getByLabel('Genre')).toHaveValue('pop');
});

test('MIDI input following is offered, and the played theme waits for an input', async ({ page }) => {
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await composer.getByText('Sound & MIDI').click();
  await expect(composer.getByLabel('Follow MIDI input')).toHaveValue('none');
  await expect(composer.getByRole('button', { name: 'Use played theme' })).toBeDisabled();
});

test('the gallery shows every emotion for a genre and a summary of all genres', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/gallery.html');
  await expect(page.locator('.card')).toHaveCount(8);
  await expect(page.locator('#summary tbody tr')).toHaveCount(28);
  await page.getByLabel('Genre').selectOption('reggae');
  await expect(page.locator('.card').first()).toContainText('Repeated bars');
  await page.locator('button[data-play]').first().click();
  await expect(page.locator('button[data-play]').first()).toHaveAttribute('aria-pressed', 'true');
  await page.locator('button[data-play]').first().click();
  await expect(page.locator('button[data-play]').first()).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('tempo is set with a slider or by tapping the beat', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await composer.getByLabel('Tempo / BPM').fill('140');
  await expect(composer.locator('#tempo-value')).toHaveText('140 BPM');
  await expect(composer.locator('#score-meta')).toContainText('140 BPM');
  const tap = composer.getByRole('button', { name: 'Tap' });
  // Freeze time so only the simulated 500 ms between taps counts.
  await page.clock.pauseAt(Date.now() + 60_000);
  for (let i = 0; i < 4; i++) { await tap.click(); await page.clock.runFor(500); }
  await expect(composer.getByLabel('Tempo / BPM')).toHaveValue('120');
  await expect(composer.locator('#tempo-value')).toHaveText('120 BPM');
});

test('bars can be chosen by click or keyboard to play from them', async ({ page }) => {
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await page.evaluate(() => { (document.querySelector('audiobus-composer') as any).setOutput({ label: 'Test', send: () => {} }); });
  const bars = composer.getByRole('toolbar', { name: /Bars/ }).getByRole('button');
  await expect(bars).toHaveCount(8);
  await bars.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(bars.nth(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(bars.nth(7)).toBeFocused();
  await expect(bars.nth(7)).toHaveAttribute('tabindex', '0');
  await expect(bars.first()).toHaveAttribute('tabindex', '-1');
  await bars.nth(5).click();
  await expect(composer.locator('#live-label')).toHaveText('Composing live');
  await expect(composer.locator('#bar-pill')).toHaveText('Bar 6 / 8');
  await expect(bars.nth(5)).toHaveAttribute('aria-current', '');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await expect(composer.locator('#bar-pill')).toHaveText('Bar 1 / 8');
  await composer.getByRole('button', { name: 'Stop', exact: true }).click();
});

test('performance panel offers nine next-bar options with dynamic hints and arms/cancels cleanly', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  const cues = composer.locator('#perf-cues .cue');
  await expect(cues).toHaveCount(9);
  await expect(composer.locator('[data-cue-hint="key-change"]')).toHaveText('C → D');

  await composer.getByLabel('Genre').selectOption('house');
  await expect(composer.locator('[data-cue-hint="bridge"]')).toHaveText('→ Break');
  await expect(composer.locator('[data-cue-hint="drop"]')).toHaveText('Full band peak');

  await composer.getByLabel('Genre').selectOption('rock');
  await expect(composer.locator('[data-cue-hint="bridge"]')).toHaveText('Contrast shift');
  await expect(composer.locator('[data-cue-hint="drop"]')).toHaveText('→ Last chorus');

  const keyChange = composer.locator('[data-cue="key-change"]');
  await keyChange.click();
  await expect(keyChange).toHaveAttribute('aria-pressed', 'true');
  await expect(composer.locator('#perf-status')).toContainText('Key change armed');
  await expect(composer.locator('#perf-clear')).toBeVisible();
  await expect(composer.locator('#live-label')).toHaveText('Ready to compose');
  await expect(composer.locator('#score-meta')).toContainText('Key change');

  // Second click toggles off, Cancel and Escape also clear armed cues, and keys 1-6 arm cues.
  await keyChange.click();
  await expect(keyChange).toHaveAttribute('aria-pressed', 'false');
  await expect(composer.locator('#perf-clear')).toBeHidden();

  await composer.locator('[data-cue="crescendo"]').focus();
  await page.keyboard.press('2');
  await expect(composer.locator('[data-cue="breakdown"]')).toHaveAttribute('aria-pressed', 'true');
  await composer.locator('#perf-clear').click();
  await expect(composer.locator('[data-cue="breakdown"]')).toHaveAttribute('aria-pressed', 'false');

  await page.keyboard.press('6');
  await expect(composer.locator('[data-cue="resolve"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(composer.locator('.chord')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(composer.locator('[data-cue="resolve"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(composer.locator('.chord')).toHaveCount(8);
  expect(errors).toEqual([]);
});

test('performance panel steers the track on the next bar in real time', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await page.evaluate(() => {
    const el = document.querySelector('audiobus-composer') as any;
    (window as any).perfNotes = [];
    (window as any).cueEvents = [];
    el.hostClock = true;
    el.setOutput({ label: 'Perf sink', send: (bytes: number[]) => (window as any).perfNotes.push([...bytes]) });
    el.addEventListener('composer-cue', (e: CustomEvent) => (window as any).cueEvents.push(e.detail));
    el.configure({ genre: 'rock', root: 0, energy: 0.35, tempo: 120 });
    return el.start();
  });

  await composer.locator('[data-cue="bridge"]').click();
  await expect(composer.locator('#perf-status')).toContainText('Bridge armed for bar 2');
  await page.evaluate(() => {
    const el = document.querySelector('audiobus-composer') as any;
    el.advance(3.6);
    el.advance(0.5);
  });
  await expect(composer.locator('#score-meta')).toContainText('Bridge');

  await composer.locator('[data-cue="key-change"]').click();
  await page.evaluate(() => {
    const el = document.querySelector('audiobus-composer') as any;
    el.advance(3.5);
    el.advance(0.5);
  });
  await expect(composer.locator('[name="root"]')).toHaveValue('2');
  await expect(composer.locator('[data-cue-hint="key-change"]')).toHaveText('D → E');
  await expect(composer.locator('#applied')).toContainText('Applied:');

  await composer.locator('[data-cue="crescendo"]').click();
  await page.evaluate(() => (document.querySelector('audiobus-composer') as any).advance(3.6));
  await expect(composer.locator('#perf-status')).toContainText('Active: Crescendo');
  const energyAfter = await composer.locator('[name="energy"]').inputValue();
  expect(Number(energyAfter)).toBeGreaterThanOrEqual(0.65);

  await page.evaluate(() => (document.querySelector('audiobus-composer') as any).finish());
  await composer.locator('[data-cue="resolve"]').click();
  await page.evaluate(() => {
    const el = document.querySelector('audiobus-composer') as any;
    el.advance(0.1);
    el.advance(4.5);
  });
  await expect(composer.locator('#live-label')).toHaveText('Ready to compose');

  const check = await page.evaluate(() => {
    const active = new Set();
    for (const [s, p] of (window as any).perfNotes as number[][]) {
      const k = `${s & 15}:${p}`;
      if ((s & 240) === 144) active.add(k);
      else if ((s & 240) === 128) active.delete(k);
    }
    return {
      active: active.size,
      count: (window as any).perfNotes.length,
      cueEvents: (window as any).cueEvents.length,
      overflow: document.documentElement.scrollWidth <= innerWidth,
    };
  });
  expect(check.count).toBeGreaterThan(0);
  expect(check.active).toBe(0);
  expect(check.cueEvents).toBeGreaterThanOrEqual(4);
  expect(check.overflow).toBe(true);
  expect(errors).toEqual([]);
});

test('tuning, groove, dynamics, genre mixing and algorithm combination work in the UI', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  await composer.getByText('Theme & harmony').click();
  await composer.getByLabel('Tuning').selectOption('just');
  await expect(composer.locator('#score-meta')).toContainText('Just Intonation');
  await composer.getByLabel('Groove').selectOption('polyrhythm');
  await expect(composer.locator('#score-meta')).toContainText('Polyrhythm');
  await composer.getByLabel('Bridges & endings').selectOption('dramatic');
  expect(await composer.locator('.chord .bar-bridge').count()).toBeGreaterThan(0);
  await composer.getByLabel('Blend style').selectOption('dnb');
  await expect(composer.locator('#score-meta')).toContainText('Pop × Drum & bass');
  await expect(composer.getByLabel('Blend mode')).toBeEnabled();
  await composer.getByLabel('Combine algorithm').selectOption('life');
  await expect(composer.getByLabel('Combine mode')).toBeEnabled();
  await expect(composer.locator('#reason')).toContainText('game of life');
  await expect(page).toHaveURL(/tuning=just/);
  await expect(page).toHaveURL(/transitions=dramatic/);
  await expect(page).toHaveURL(/mixGenre=dnb/);
  await expect(page).toHaveURL(/mixAlgo=life/);
  expect(errors).toEqual([]);
});

test('Plutchik follower creates a bar for each step to the next emotion and highlights the wheel path', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  const composer = page.locator('audiobus-composer');
  // Starting at Joy, click Sadness (opposite side of Plutchik wheel: Trust -> Fear -> Surprise -> Sadness).
  await composer.locator('path[data-selection="sadness:sadness"]').click();
  await expect(composer.locator('#emotion-label')).toHaveText('Sadness');
  const barEmotions = await composer.locator('.chord .bar-emotion').allTextContents();
  expect(barEmotions.slice(0, 4)).toEqual(['Trust', 'Fear', 'Surprise', 'Sadness']);
  // Intermediate petals along the path are highlighted on the Plutchik SVG.
  await expect(composer.locator('path.path-step')).toHaveCount(3);
  expect(errors).toEqual([]);
});
