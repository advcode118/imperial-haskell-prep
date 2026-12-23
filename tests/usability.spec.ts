import { expect, test, type Page } from '@playwright/test';

const DRILL = '#/drills/trees-adts/trees-rose-foldable';

/** Runs the harness's test list; the last test fails when `failLast` is set. */
async function mockPlayground(page: Page, { failLast = false, hang = false } = {}) {
  await page.route('https://play.haskell.org/submit', async (route) => {
    if (hang) return;
    const { code } = route.request().postDataJSON() as { code: string };
    const names = [...code.matchAll(/^ {2}_ihpRun(?:Eq|QC) ("(?:[^"\\]|\\.)*")/gm)].map(
      (m) => JSON.parse(m[1]!) as string,
    );
    const lines = names.map((n, i) =>
      failLast && i === names.length - 1 ? `##FAIL\t${n}\t1\t2` : `##PASS\t${n}`,
    );
    const body = { ec: 0, ghcout: '', sout: [...lines, '##DONE', ''].join('\n'), serr: '', timesecs: 0.1 };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

const replInput = (page: Page) => page.getByLabel('GHCi expression or command');

test('top bar controls never overlap on small phones', async ({ page }) => {
  for (const width of [320, 340, 359, 360]) {
    await page.setViewportSize({ width, height: 640 });
    for (const route of ['#/exams/paper-1', DRILL, '#/ghci']) {
      await page.goto(route);
      const focus = page.getByRole('button', { name: /^(Focus|Exit focus)$/ });
      for (const label of ['Focus', 'Exit focus']) {
        await expect(focus).toHaveText(label);
        const gap = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll('.topbar .btn, .topbar .brand-link')]
            .map((e) => e.getBoundingClientRect())
            .filter((r) => r.width > 0);
          return Math.min(
            window.innerWidth - boxes.at(-1)!.right,
            ...boxes.slice(1).map((r, i) => r.left - boxes[i]!.right),
          );
        });
        expect(gap, `${route} at ${width}px, ${label}`).toBeGreaterThanOrEqual(0);
        await focus.click();
      }
    }
  }
});

test('the exam timer follows the clock, announces the end, and shows its preset', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-02T10:00:00Z') });
  await page.goto('#/exams/paper-1');
  const readout = page.locator('.timer-readout');
  const preset = page.getByLabel('Timer duration preset');
  await preset.selectOption({ label: '60m' });
  await expect(readout).toHaveText('01:00:00');
  await expect(preset.locator('option:checked')).toHaveText('Set time…');

  await page.getByRole('button', { name: 'Start timer' }).click();
  // fastForward fires each timer at most once, like a throttled background tab.
  await page.clock.fastForward('30:00');
  await expect(readout).toHaveText('00:30:00');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.clock.fastForward('10:00');
  await expect(readout).toHaveText('00:30:00');
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.clock.fastForward('31:00');
  await expect(readout).toHaveText('00:00:00');
  await expect(page.getByRole('status').filter({ hasText: 'Time’s up' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeDisabled();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(readout).toHaveText('03:00:00');
});

test('phone: the run bar keeps the time and a Cancel button in reach', async ({ page }) => {
  await mockPlayground(page, { hang: true });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('#/exams/paper-1');
  const bar = page.locator('.mobile-run-bar');
  await expect(bar).toContainText('03:00:00');
  await bar.getByRole('button', { name: 'Run Part 1 tests' }).click();
  await bar.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.test-results')).toContainText('Cancelled');
  await expect(bar.getByRole('button', { name: 'Run all' })).toBeVisible();
});

test('embedded GHCi loads on the first click and keeps its session across tabs', async ({ page }) => {
  await mockPlayground(page);
  await page.goto('#/exams/paper-1');
  await page.getByRole('button', { name: 'Load in GHCi (:r)' }).click();
  const log = page.getByRole('log');
  await expect(log).toContainText(':reload');

  await replInput(page).fill(':browse Data.Map');
  await replInput(page).press('Enter');
  await expect(log).toContainText('insertWith :: Ord k =>');
  await page.getByRole('tab', { name: 'Test Output' }).click();
  await expect(replInput(page)).toBeHidden();
  await page.getByRole('tab', { name: 'Embedded GHCi' }).click();
  await expect(log).toContainText('insertWith :: Ord k =>');

  // GHCi still holds the old module after an edit, and says so.
  const stale = page.getByText('Editor changed since GHCi last read it');
  await expect(stale).toHaveCount(0);
  await page.getByRole('textbox', { name: /Exam editor/ }).click();
  await page.keyboard.type('-- edit\n');
  await expect(stale).toBeVisible();
  await page.getByRole('button', { name: 'Load in GHCi (:r)' }).click();
  await expect(stale).toHaveCount(0);
});

test('failing tests are listed before passing ones', async ({ page }) => {
  await mockPlayground(page, { failLast: true });
  await page.goto('#/exams/paper-1');
  await page.getByRole('button', { name: 'Run Part 1 tests', exact: true }).click();
  const cases = page.locator('.test-case');
  await expect(cases.first()).toContainText('✕ Fail');
  await expect(cases.nth(1)).toContainText('✓ Pass');
});

test('a solved write drill links to the next one', async ({ page }) => {
  await mockPlayground(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(DRILL);
  await page.locator('.mobile-run-bar').getByRole('button', { name: 'Run tests' }).click();
  await page.getByRole('link', { name: 'Next drill →' }).click();
  await expect(page).not.toHaveURL(/trees-rose-foldable/);
  await expect(page.locator('.test-case')).toHaveCount(0);
});
