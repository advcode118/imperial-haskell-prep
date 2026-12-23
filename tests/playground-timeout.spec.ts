import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

interface Submission {
  /** Test labels in the program, e.g. "[Part 2] merge keeps ranks". */
  names: string[];
  /** Distinct "Part N" labels, for a run of a whole paper or its fallback. */
  parts: string[];
  opt: string;
  at: number;
}

type Reply = 'timeout' | 'pass' | 'hang' | { fail: string } | { compileError: string };

/** Answers like play.haskell.org: runs the program's test list according to `reply`. */
async function mockPlayground(page: Page, reply: (s: Submission, index: number) => Reply) {
  const seen: Submission[] = [];
  await page.route('https://play.haskell.org/submit', async (route) => {
    const { code, opt } = route.request().postDataJSON() as { code: string; opt: string };
    const names = [...code.matchAll(/^ {2}_ihpRun(?:Eq|QC) ("(?:[^"\\]|\\.)*")/gm)].map(
      (m) => JSON.parse(m[1]!) as string,
    );
    const parts = [...new Set(names.flatMap((n) => /^\[(Part \d+)\] /.exec(n)?.[1] ?? []))];
    const submission = { names, parts, opt, at: Date.now() };
    seen.push(submission);
    const r = reply(submission, seen.length - 1);
    if (r === 'hang') return;
    let body: object;
    if (r === 'timeout') {
      body = { err: 'timeout' };
    } else if (typeof r === 'object' && 'compileError' in r) {
      body = { ec: 1, ghcout: r.compileError, sout: '', serr: '', timesecs: 0.5 };
    } else {
      const failing = typeof r === 'object' ? r.fail : null;
      const lines = names.map((n) =>
        failing && n.startsWith(failing) ? `##FAIL\t${n}\t1\t2` : `##PASS\t${n}`,
      );
      body = { ec: 0, ghcout: '', sout: [...lines, '##DONE', ''].join('\n'), serr: '', timesecs: 0.5 };
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return seen;
}

const output = (page: Page) => page.locator('.test-results');
const marked = (page: Page) =>
  page.evaluate(() => {
    for (const value of Object.values(localStorage)) {
      const exams = (JSON.parse(String(value).startsWith('{') ? value : '{}') as {
        exams?: Record<string, { passedParts: string[] }>;
      }).exams;
      if (exams?.['paper-1']) return exams['paper-1'].passedParts.length;
    }
    return 0;
  });
const partMark = (page: Page, n: number) =>
  page.getByRole('navigation', { name: 'Exam parts' }).getByRole('button', { name: new RegExp(`✓ Part ${n}`) });

async function runAll(page: Page) {
  await page.getByRole('button', { name: 'Run all parts' }).click();
}

async function expectTimeoutMessage(page: Page) {
  await expect(output(page)).toContainText('play.haskell.org stopped this run after its time limit');
  await expect(output(page)).toContainText('Time limit reached');
  await expect(page.getByText(/unreachable/i)).toHaveCount(0);
}

test('a full run that times out is retried part by part and merged like a combined run', async ({ page }) => {
  // Part 3 has one failing test in both runs.
  const failing = { fail: '[Part 3]' };
  let timeOutFullRun = false;
  const seen = await mockPlayground(page, (s) =>
    s.parts.length > 1 && timeOutFullRun ? 'timeout' : s.parts.includes('Part 3') ? failing : 'pass',
  );
  await page.goto('#/exams/paper-1');
  await runAll(page);
  await expect(output(page)).toContainText(/\d+ \/ \d+ tests passed/);
  const combinedCases = await page.locator('.test-case').allInnerTexts();
  const combinedCount = await page.locator('.test-summary span').first().innerText();
  const combinedMarks = await marked(page);
  expect(seen).toHaveLength(1);
  expect(seen[0]!.opt).toBe('O0');
  expect(combinedMarks).toBe(3);

  // Same paper again from a clean store, now through the fallback.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  expect(await marked(page)).toBe(0);
  timeOutFullRun = true;
  await runAll(page);
  await expect(output(page)).toContainText(
    /Full run timed out; running parts separately… Part 2 \(2 of 4\)/,
    { timeout: 10_000 },
  );
  await expect(output(page)).toContainText(/\d+ \/ \d+ tests passed/, { timeout: 15_000 });

  expect(await page.locator('.test-case').allInnerTexts()).toEqual(combinedCases);
  expect(await page.locator('.test-summary span').first().innerText()).toBe(combinedCount);
  expect(await marked(page)).toBe(combinedMarks);
  for (const n of [1, 2, 4]) await expect(partMark(page, n)).toBeVisible();
  await expect(partMark(page, 3)).toHaveCount(0);

  const fallback = seen.slice(1);
  expect(fallback.map((s) => s.parts.join())).toEqual([
    'Part 1,Part 2,Part 3,Part 4', 'Part 1', 'Part 2', 'Part 3', 'Part 4',
  ]);
  for (let i = 1; i < fallback.length; i++) {
    // The site leaves 1500 ms between submissions; allow for timer jitter in the mock.
    expect(fallback[i]!.at - fallback[i - 1]!.at).toBeGreaterThan(1400);
  }
});

test('a part that times out on its own is named, and nothing is marked as passed', async ({ page }) => {
  await mockPlayground(page, (s) => (s.parts.includes('Part 2') ? 'timeout' : 'pass'));
  await page.goto('#/exams/paper-1');
  await runAll(page);
  await expect(output(page)).toContainText('Time limit reached', { timeout: 20_000 });
  await expectTimeoutMessage(page);
  await expect(output(page)).toContainText('Try running one part at a time');
  const rows = output(page).getByRole('listitem');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText(/Part 1: (\d+) \/ \1 tests passed/);
  await expect(rows.nth(1)).toHaveText('Part 2: ! timed out');
  await expect(rows.nth(3)).toContainText(/Part 4: (\d+) \/ \1 tests passed/);
  expect(await marked(page)).toBe(0);

  const axe = await new AxeBuilder({ page }).include('.test-results').analyze();
  expect(axe.violations).toEqual([]);
});

test('a compile error found while running parts separately is the whole result', async ({ page }) => {
  const seen = await mockPlayground(page, (s) =>
    s.parts.length > 1
      ? 'timeout'
      : s.parts[0] === 'Part 2'
        ? { compileError: 'Main.hs:9:1: error: [GHC-88464]\n    Variable not in scope: extractMin\n' }
        : 'pass',
  );
  await page.goto('#/exams/paper-1');
  await runAll(page);
  await expect(output(page)).toContainText('Compile error', { timeout: 15_000 });
  await expect(output(page)).toContainText('Variable not in scope: extractMin');
  expect(seen).toHaveLength(3);
  expect(await marked(page)).toBe(0);
});

test('cancelling stops the part-by-part run', async ({ page }) => {
  const seen = await mockPlayground(page, (s) =>
    s.parts.length > 1 ? 'timeout' : s.parts[0] === 'Part 2' ? 'hang' : 'pass',
  );
  await page.goto('#/exams/paper-1');
  await runAll(page);
  await expect.poll(() => seen.length, { timeout: 15_000 }).toBe(3);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(output(page)).toContainText('Cancelled');
  await expect(page.getByRole('button', { name: 'Run all parts' })).toBeVisible();
  await page.waitForTimeout(2000); // longer than the rate-limit gap
  expect(seen).toHaveLength(3);
  expect(await marked(page)).toBe(0);
});

test('edits made while parts run separately are kept', async ({ page }) => {
  await mockPlayground(page, (s) => (s.parts.length > 1 ? 'timeout' : 'pass'));
  await page.goto('#/exams/paper-1');
  await runAll(page);
  await expect(output(page)).toContainText('running parts separately');
  await page.getByRole('textbox', { name: /Exam editor/ }).click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.type('-- edited mid-run\n');
  await expect(output(page)).toContainText(/(\d+) \/ \1 tests passed/, { timeout: 15_000 });
  await page.reload();
  await expect(page.locator('.cm-content')).toContainText('-- edited mid-run');
  expect(await marked(page)).toBe(4);
});

test('edits made while a single part runs are kept', async ({ page }) => {
  // Hold the reply back until the edit has been made.
  let release = () => {};
  const edited = new Promise<void>((resolve) => (release = resolve));
  await page.route('https://play.haskell.org/submit', async (route) => {
    const { code } = route.request().postDataJSON() as { code: string };
    const names = [...code.matchAll(/^ {2}_ihpRun(?:Eq|QC) ("(?:[^"\\]|\\.)*")/gm)].map(
      (m) => JSON.parse(m[1]!) as string,
    );
    await edited;
    const sout = [...names.map((n) => `##PASS\t${n}`), '##DONE', ''].join('\n');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ec: 0, ghcout: '', sout, serr: '', timesecs: 0.5 }),
    });
  });
  await page.goto('#/exams/paper-1');
  await page.getByRole('button', { name: 'Run Part 1 tests', exact: true }).click();
  await expect(output(page)).toContainText('…');
  await page.getByRole('textbox', { name: /Exam editor/ }).click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.type('-- edited mid-run\n');
  release();
  await expect(output(page)).toContainText(/(\d+) \/ \1 tests passed/);
  expect(await marked(page)).toBe(1);
  await page.reload();
  await expect(page.locator('.cm-content')).toContainText('-- edited mid-run');
  expect(await marked(page)).toBe(1);
});

test('a single part, a drill, and GHCi all report a timeout as a timeout', async ({ page }) => {
  const seen = await mockPlayground(page, () => 'timeout');

  await page.goto('#/exams/paper-1');
  await page.getByRole('button', { name: 'Run Part 1 tests', exact: true }).click();
  await expectTimeoutMessage(page);
  expect(seen).toHaveLength(1);
  expect(await marked(page)).toBe(0);

  await page.goto('#/drills/trees-adts/trees-rose-foldable');
  await page.getByRole('button', { name: /Run tests/ }).click();
  await expectTimeoutMessage(page);
  await expect(output(page)).not.toContainText('one part at a time');
  await expect(page.getByText(/^✓ Solved/)).toHaveCount(0);

  await page.goto('#/ghci');
  const input = page.getByLabel('GHCi expression or command');
  await input.fill('length [1 ..]');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('stopped this run after its time limit');
  await page.getByRole('button', { name: /Run main/ }).click();
  await expectTimeoutMessage(page);
});
