import { expect, test, type Page } from '@playwright/test';
import { stubPdfs } from './real-papers';

const PAPERS = ['paper-1', 'paper-2', 'paper-3', 'paper-4', 'paper-5', 'paper-6'];
const SIZES = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];
const ROUTES = [
  '#/',
  '#/ghci',
  '#/technique',
  '#/drills',
  '#/drills/trees-adts',
  '#/drills/trees-adts/trees-rose-foldable',
  '#/drills/map-set/map-insertwith-order',
  '#/exams',
  '#/exams/paper-1',
  '#/exams/paper-2',
  '#/exams/paper-3',
  '#/exams/paper-4',
  '#/exams/paper-5',
  '#/exams/paper-6',
  '#/exams/real-2013-binomial-heaps',
  '#/exams/real-2012-labelled-transition-systems',
  '#/no-such-page',
];

const spec = (page: Page) => page.getByRole('region', { name: 'Exam specification text' });
const parts = (page: Page) => page.getByRole('navigation', { name: 'Exam parts' });
const partLink = (page: Page, n: number) =>
  parts(page).getByRole('button', { name: new RegExp(`Part ${n}`) });
const partHeading = (page: Page, n: number) =>
  spec(page).getByRole('heading', { level: 2, name: new RegExp(`^Part ${n}: `) });
const editorPane = (page: Page) =>
  page.getByRole('region', { name: 'Exam code editor and test runner' });

async function openPaper(page: Page, paper = 'paper-1') {
  await page.goto(`#/exams/${paper}`);
  await expect(spec(page)).toBeVisible();
}

async function expectActivePart(page: Page, n: number) {
  await expect(partLink(page, n)).toHaveAttribute('aria-current', 'location');
  await expect(parts(page).locator('[aria-current]')).toHaveCount(1);
}

/** Waits for a scroll animation to end: a key pressed during one can be lost. */
async function scrollSettled(page: Page) {
  await spec(page).evaluate(async (doc) => {
    const offset = () => doc.scrollTop + window.scrollY;
    let last = offset();
    let since = performance.now();
    while (performance.now() - since < 150) {
      await new Promise(requestAnimationFrame);
      if (offset() !== last) {
        last = offset();
        since = performance.now();
      }
    }
  });
}

/** Records which test names each submitted program contains; passes nothing. */
async function mockPlayground(page: Page): Promise<string[]> {
  const programs: string[] = [];
  await page.route('https://play.haskell.org/submit', async (route) => {
    programs.push((route.request().postDataJSON() as { code: string }).code);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ec: 0, ghcout: '', sout: '##DONE\n', serr: '', timesecs: 0.1 }),
    });
  });
  return programs;
}

for (const paper of PAPERS) {
  test(`${paper}: the spec pane is one document in exam order`, async ({ page }) => {
    await openPaper(page, paper);
    const doc = spec(page);

    await expect(doc.getByText(/^An original 3-hour/)).toBeVisible();
    await expect(doc.getByRole('heading', { name: 'Exam rules' })).toBeVisible();
    await expect(doc.getByRole('heading', { name: 'Requirements' })).toHaveCount(4);

    const headings = await doc.getByRole('heading', { level: 2 }).allTextContents();
    expect(headings.slice(1).map((h) => h.trim().slice(0, 7))).toEqual([
      'Part 1:',
      'Part 2:',
      'Part 3:',
      'Part 4:',
      'Referen',
    ]);

    const runs = await doc.getByRole('button', { name: /^Run/ }).allTextContents();
    expect(runs).toHaveLength(4);
    runs.forEach((label, i) => expect(label).toMatch(new RegExp(`^Run Part ${i + 1} tests \\(\\d+\\)$`)));
  });
}

for (const size of SIZES) {
  for (const paper of PAPERS) {
    test(`${paper} at ${size.width}x${size.height}: wheel and keyboard reach both ends`, async ({ page }) => {
      await page.setViewportSize(size);
      await openPaper(page, paper);
      const doc = spec(page);
      const first = doc.getByText(/^Paper \d · 3 hours/);
      const last = doc.getByRole('button', { name: 'Reveal reference solution' });
      const inView = { ratio: 1 };

      await page.mouse.move(150 + (size.width > 960 ? 300 : 0), size.height / 2);
      await page.mouse.wheel(0, 20_000);
      await expect(last).toBeInViewport(inView);
      await expectActivePart(page, 4);
      await scrollSettled(page);
      if (size.width <= 960) {
        // Not hidden behind the fixed run bar.
        const lastBox = (await last.boundingBox())!;
        const bar = (await page.locator('.mobile-run-bar').boundingBox())!;
        expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(bar.y);
      }
      await page.mouse.wheel(0, -20_000);
      await expect(first).toBeInViewport(inView);
      await expectActivePart(page, 1);
      await scrollSettled(page);
      await doc.focus();
      await expect(doc).toBeFocused();
      await page.keyboard.press('End');
      await expect(last).toBeInViewport(inView);
      await scrollSettled(page);
      await page.keyboard.press('Home');
      await expect(first).toBeInViewport(inView);

      // The pane scrolls on wide screens, the page on narrow ones.
      const offset = () => doc.evaluate((e) => e.scrollTop + window.scrollY);
      await expect.poll(offset).toBe(0);
      await scrollSettled(page);
      await page.keyboard.press('ArrowDown');
      await expect.poll(offset).toBeGreaterThan(0);
      await scrollSettled(page);
      await page.keyboard.press('PageDown');
      await expect.poll(offset).toBeGreaterThan(size.height / 4);
    });
  }

  test(`jump links at ${size.width}x${size.height} scroll, focus and highlight`, async ({ page }) => {
    await page.setViewportSize(size);
    await openPaper(page);
    await expectActivePart(page, 1);

    for (const n of [3, 4, 2]) {
      await partLink(page, n).click();
      await expect(partHeading(page, n)).toBeFocused();
      await expect(partHeading(page, n)).toBeInViewport({ ratio: 1 });
      await expectActivePart(page, n);
      const nav = (await parts(page).boundingBox())!;
      await expect
        .poll(async () => (await partHeading(page, n).boundingBox())!.y)
        .toBeGreaterThanOrEqual(nav.y + nav.height);
    }
  });
}

test('[ and ] move through the parts', async ({ page }) => {
  await openPaper(page);
  await page.keyboard.press(']');
  await expect(partHeading(page, 2)).toBeFocused();
  await expectActivePart(page, 2);
  await page.keyboard.press(']');
  await page.keyboard.press(']');
  await expect(partHeading(page, 4)).toBeFocused();
  await expect(partHeading(page, 4)).toBeInViewport();
  await page.keyboard.press('[');
  await expect(partHeading(page, 3)).toBeFocused();
  await expectActivePart(page, 3);
});

test('jumps scroll instantly under prefers-reduced-motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPaper(page);
  const moved = await page.evaluate(() => {
    const body = document.querySelector('.spec-doc')!;
    const link = document.querySelectorAll<HTMLButtonElement>('.spec-nav button')[2]!;
    link.click();
    const top = body.scrollTop;
    return new Promise<[number, number]>((done) =>
      setTimeout(() => done([top, body.scrollTop]), 400),
    );
  });
  expect(moved[0]).toBeGreaterThan(0);
  expect(moved[0]).toBe(moved[1]);
});

test('run controls always name, and run, their own part', async ({ page }) => {
  const programs = await mockPlayground(page);
  await openPaper(page);
  const shared = editorPane(page).getByRole('button', { name: /^Run Part/ });
  await expect(shared).toHaveText('Run Part 1 tests');

  // A part's own button runs that part even while another part is active.
  await partLink(page, 3).click();
  await expect(shared).toHaveText('Run Part 3 tests');
  await spec(page).getByRole('button', { name: /^Run Part 2 tests/ }).evaluate((b: HTMLElement) => b.click());
  await expect.poll(() => programs.length).toBe(1);
  expect(programs[0]).toContain('extractMin on empty forest');
  expect(programs[0]).not.toContain('isValidForest rejects duplicate ranks');

  // Ctrl+Enter runs whatever part the shared button names.
  await partLink(page, 4).click();
  await expect(shared).toHaveText('Run Part 4 tests');
  await expect(shared).toBeEnabled();
  await page.getByRole('textbox', { name: /Exam editor/ }).click();
  await page.keyboard.press('Control+Enter');
  await expect.poll(() => programs.length, { timeout: 10_000 }).toBe(2);
  expect(programs[1]).toContain('Dispatch on empty queue');
  expect(programs[1]).not.toContain('extractMin on empty forest');
});

test('narrow: the run bar names the part, and the reading position survives a pane switch', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPaper(page);
  await partLink(page, 3).click();
  const bar = page.locator('.mobile-run-bar');
  await expect(bar.getByRole('button', { name: 'Run Part 3 tests' })).toBeVisible();
  await expect(partHeading(page, 3)).toBeInViewport({ ratio: 1 });

  await page.getByRole('tab', { name: /Editor/ }).click();
  await expect(page.locator('.cm-editor')).toBeInViewport();
  await expect(bar.getByRole('button', { name: 'Run Part 3 tests' })).toBeVisible();

  await page.getByRole('tab', { name: 'Specification' }).click();
  await expect(partHeading(page, 3)).toBeInViewport({ ratio: 1 });
  await expectActivePart(page, 3);
});

test('narrow: running a part shows its results', async ({ page }) => {
  await mockPlayground(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openPaper(page);
  await spec(page).getByRole('button', { name: /^Run Part 2 tests/ }).click();
  await expect(page.locator('.test-summary').first()).toBeInViewport({ ratio: 1 });
});

test('the reference solution stays hidden until revealed', async ({ page }) => {
  await openPaper(page);
  const notes = spec(page).getByRole('heading', { name: 'Technique notes', exact: true });
  await expect(notes).toHaveCount(0);
  await expect(spec(page).getByText('module PriorityForest where')).toHaveCount(0);
  await spec(page).getByRole('button', { name: 'Reveal reference solution' }).click();
  await expect(notes).toHaveCount(1);
  await expect(spec(page).getByText('module PriorityForest where')).toHaveCount(1);
  await spec(page).getByRole('button', { name: 'Hide solution' }).click();
  await expect(notes).toHaveCount(0);
});

test('a long module scrolls inside the editor', async ({ page }) => {
  await openPaper(page);
  const scroller = page.locator('.cm-scroller');
  await scroller.hover();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => scroller.evaluate((e) => e.scrollTop)).toBeGreaterThan(300);
  await expectActivePart(page, 1);
});

for (const width of [390, 820]) {
  test(`no route overflows sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await stubPdfs(page);
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator('.route-loading')).toHaveCount(0);
      await page.locator('#main-content h1').first().waitFor({ state: 'attached' });
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, route).toBeLessThanOrEqual(width);
    }
  });
}
