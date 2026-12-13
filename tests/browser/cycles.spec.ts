import { test, expect } from '@playwright/test';

test('layer patterns, reject a bad draft, undo a part and recall a share link', async ({ page }) => {
  await page.goto('/');
  const panel = page.locator('audiobus-composer');
  const editor = panel.locator('.cycles');
  await editor.locator('summary').click();
  const pad = editor.getByRole('button', { name: 'Tresillo' });
  if (test.info().project.name === 'mobile') await pad.tap();
  else await pad.click();
  await expect(pad).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/cycles=/);
  const bass = page.url();
  await editor.getByRole('button', { name: 'Break', exact: true }).click();
  await expect(editor.locator('#cycle-count')).toContainText('percussion + bass');
  await expect(editor.locator('#cycle-strip div')).toHaveCount(8);
  const both = page.url();
  await panel.evaluate(async (el: any) => {
    el.hostClock = true;
    el.setOutput({ send() {} });
    await el.start();
  });
  const input = editor.getByLabel('One bar');
  await input.fill('bd [hh');
  await editor.getByRole('button', { name: 'Apply' }).click();
  await expect(editor.getByRole('status')).toContainText('unchanged');
  expect(page.url()).toBe(both);
  await panel.evaluate((el: any) => { el.configure({ energy: .6 }); el.advance(4); });
  await expect(input).toHaveValue('bd [hh');
  expect(await panel.evaluate((el: any) => el.playing)).toBe(true);
  await input.fill('bd*3');
  await input.press('Enter');
  await panel.evaluate((el: any) => el.advance(4));
  expect(await panel.evaluate((el: any) => el.score.events.filter((e: any) =>
    e.part === 'percussion' && e.start >= 8 && e.start < 12).map((e: any) => e.pitch))).toEqual([36, 36, 36]);
  await editor.locator('#cycle-undo').click();
  await editor.locator('#cycle-undo').click();
  expect(new URL(page.url()).hash.split('cycles=')[1]).toEqual(new URL(bass).hash.split('cycles=')[1]);
  await page.reload();
  await editor.locator('summary').click();
  await expect(input).toHaveValue('0(3,8)');
  await expect(pad).toHaveAttribute('aria-pressed', 'true');
  await editor.getByRole('button', { name: 'Clear part' }).click();
  await expect(page).not.toHaveURL(/cycles=/);
  expect(await editor.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
