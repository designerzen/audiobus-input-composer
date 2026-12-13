import { test, expect } from '@playwright/test';

test('choose a meter, save a bar, recall it across reloads and clear it without starting', async ({ page }) => {
  await page.goto('/');
  const panel = page.locator('audiobus-composer');
  const bars = panel.locator('.chord[data-bar]');
  await panel.getByText('Theme & harmony').click();
  await panel.getByRole('combobox', { name: 'Meter', exact: true }).selectOption('7/8');
  await expect(panel.locator('#meter-label')).toHaveText('7/8');
  await expect(panel.locator('.roll .grid-line')).toHaveCount(9);
  await expect(panel.locator('.roll .minor-grid[y2="182"]')).toHaveCount(16);
  await panel.getByRole('button', { name: 'Pin', exact: true }).click();
  await bars.nth(1).click();
  await expect(panel.locator('#pin-label')).toContainText('Saved');
  await expect(page).toHaveURL(/pin=/);
  const saved = await panel.evaluate((el: any) => el.options.pinned);
  await page.reload();
  await expect(panel.locator('#meter-label')).toHaveText('7/8');
  expect(await panel.evaluate((el: any) => el.options.pinned)).toEqual(saved);
  expect(await panel.evaluate((el: any) => el.score.length)).toBe(56);
  expect(await panel.evaluate((el: any) => el.score.events.filter((e: any) =>
    e.motifId === 'pinned' && e.start < 3.5).length)).toBe(saved.length);
  await panel.getByRole('button', { name: 'Clear pin' }).click();
  await expect(page).not.toHaveURL(/pin=/);
  await bars.first().click({ delay: 540 });
  await expect(panel.locator('#pin-label')).toContainText('Saved');
  expect(await panel.evaluate((el: any) => el.playing)).toBe(false);
  await panel.getByText('Theme & harmony').click();
  await panel.getByRole('combobox', { name: 'Meter', exact: true }).selectOption('4/4');
  await expect(page).not.toHaveURL(/meter=/);
  await expect(panel.locator('#meter-label')).toHaveText('4/4');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a connected MIDI keyboard can trade in compound time and disconnect cleanly', async ({ page }) => {
  await page.addInitScript(() => {
    const input = { id: 'keys', state: 'connected', name: 'Test keyboard', onmidimessage: null };
    const access = { inputs: new Map([[input.id, input]]), outputs: new Map(), onstatechange: null };
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access });
    Object.assign(window, { input, access });
  });
  await page.goto('/#meter=6%2F8');
  const panel = page.locator('audiobus-composer');
  await panel.evaluate((el: any) => {
    el.hostClock = true;
    el.setOutput({ send() {} });
  });
  await panel.getByText('Sound & MIDI').click();
  const trade = panel.getByLabel('Trade two bars with MIDI');
  await expect(trade).toBeDisabled();
  await panel.getByLabel('Follow MIDI input').selectOption('request-midi-in');
  await trade.check();
  await panel.evaluate((el: any) => el.start());
  await expect(panel.locator('#trade-status')).toContainText('Your turn');
  const answer = await panel.evaluate((el: any) => {
    const play = (pitch: number) => (window as any).input.onmidimessage({ data: [144, pitch, 100] });
    play(60);
    el.advance(.5); play(64);
    el.advance(2.5); play(67);
    el.advance(3);
    return el.score.events.filter((e: any) => e.motifId === 'player').map((e: any) => e.start);
  });
  expect(answer).toEqual([6, 6.5, 9]);
  await expect(panel.locator('#trade-status')).toContainText('Reply');
  await expect(panel.locator('#bar-pill')).toHaveText('Bar 3 / 8');
  await page.evaluate(() => (window as any).input.onmidimessage({ data: [144, 71, 80] }));
  await expect(panel.locator('#trade-status')).toContainText('Reply paused');
  await page.evaluate(() => {
    (window as any).input.state = 'disconnected';
    (window as any).access.onstatechange();
  });
  await expect(trade).not.toBeChecked();
  await expect(trade).toBeDisabled();
  await expect(panel.locator('#trade-status')).toBeHidden();
  await expect(page).not.toHaveURL(/trade|pin=/);
  await panel.evaluate((el: any) => el.stop());
});
