import { devices, expect, test, type Page } from '@playwright/test';
import { REAL_PAPERS, stubPdfs } from './real-papers';

const HEAPS = '#/exams/real-2013-binomial-heaps';
const PARTS = ['Part I', 'Part II', 'Part III', 'Part IV', 'Part V'];

const pdf = (page: Page) => page.locator('iframe.real-spec-pdf');
const editor = (page: Page) => page.getByRole('textbox', { name: /Exam editor/ });
const output = (page: Page) => page.locator('.test-results');
const openPdf = (page: Page) => page.getByRole('link', { name: /^Open PDF/ });
const progress = (page: Page, id: string) =>
  page.evaluate(
    (key) =>
      (JSON.parse(localStorage.getItem('ihp:state:v1') ?? '{}') as {
        exams?: Record<string, { draftCode: string; passedParts: string[]; remainingSeconds: number }>;
      }).exams?.[key],
    id,
  );

test.beforeEach(({ page }) => stubPdfs(page));

test('the exams page lists the 17 real papers in their own group', async ({ page }) => {
  await page.goto('#/exams');
  const group = page.getByRole('region', { name: 'Real past papers' });
  await expect(group.getByRole('heading', { level: 3 })).toHaveCount(17);
  await expect(group.getByText(/Original practice paper/)).toHaveCount(0);
  // The six practice papers are still there, outside the group.
  await expect(page.locator('main .paper-list').first().getByRole('heading', { level: 2 })).toHaveCount(6);

  await expect(group).toContainText('Jamie Willis recommends Binomial Heaps (2013)');
  await expect(group).toContainText(/none of these papers used Data\.Map or Data\.Set/);
  await expect(group).toContainText('The archive ends at 2025. The 2025/26 final (Sudoku) is not included.');
  await expect(group.getByRole('link', { name: /Tony Field at Imperial/ })).toHaveAttribute(
    'href',
    'https://wp.doc.ic.ac.uk/ajf/haskell-tests/',
  );

  for (const [id, title] of REAL_PAPERS) {
    const row = group.locator('.paper-row').filter({ has: page.getByRole('heading', { name: title }) });
    await expect(row).toContainText(id.slice(5, 9));
    await expect(row).toContainText(/Difficulty [123] of 3/);
    await expect(row.getByRole('heading').getByRole('link')).toHaveAttribute('href', `#/exams/${id}`);
    await expect(row.getByRole('link', { name: /Author’s page/ })).toHaveAttribute(
      'href',
      /^https:\/\/wp\.doc\.ic\.ac\.uk\/ajf\/[\w-]+\/$/,
    );
  }
  await expect(group.getByText('Recommended by staff')).toHaveCount(1);
});

for (const [id, title, total, marks] of REAL_PAPERS) {
  test(`${id}: opens with its PDF, parts, marks and starter code`, async ({ page }) => {
    await page.goto(`#/exams/${id}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${id.slice(5, 9)} past paper: ${title}`);

    const url = /^https:\/\/www\.doc\.ic\.ac\.uk\/~ajf\/haskelltests\/\w+\/spec\.pdf/;
    await expect(pdf(page)).toHaveAttribute('src', url);
    await expect(pdf(page)).toHaveAttribute('title', new RegExp(title));
    await expect(openPdf(page)).toHaveAttribute('href', url);
    await expect(openPdf(page)).toHaveAttribute('target', '_blank');
    const pane = (await page.getByRole('region', { name: 'Exam specification' }).boundingBox())!;
    const box = (await pdf(page).boundingBox())!;
    expect(box.width).toBeGreaterThan(pane.width - 4);
    expect(box.height).toBeGreaterThan(pane.height * 0.75);

    const tabs = page.getByRole('navigation', { name: 'Exam parts' }).getByRole('button');
    await expect(tabs).toHaveText(marks.map((m, i) => `${PARTS[i]}${m}`));

    await page.getByRole('button', { name: 'Parts and marks' }).click();
    const list = page.getByRole('region', { name: 'Parts and marks' });
    await expect(list.getByRole('heading', { level: 2 })).toHaveCount(marks.length);
    await expect(list).toContainText(`${total} marks`);
    await expect(list.getByText('Tests not added yet')).toHaveCount(marks.length);
    await expect(list).toContainText('The author does not publish solutions');
    await expect(page.getByRole('button', { name: /solution/i })).toHaveCount(0);

    await expect(editor(page)).toContainText('Starter code by Tony Field, Imperial College London');
    await expect(editor(page)).toContainText(`${id.slice(5, 9)} January test: ${title}`);
  });
}

test('extra files are linked on the papers that use them', async ({ page }) => {
  const links: Array<[string, string[]]> = [
    ['real-2020-hamts', ['hamts/bits.pdf']],
    ['real-2016-xml', ['xml/filmTable.html', 'xml/composerList.html']],
    ['real-2023-clue-solving', ['cluesolving/thesaurus.txt']],
  ];
  for (const [id, files] of links) {
    await page.goto(`#/exams/${id}`);
    await page.getByRole('button', { name: 'Parts and marks' }).click();
    for (const file of files) {
      await expect(
        page.locator(`a[href="https://www.doc.ic.ac.uk/~ajf/haskelltests/${file}"]`),
      ).toBeVisible();
    }
  }
});

test('running a part or paper without tests sends nothing and marks nothing', async ({ page }) => {
  let requests = 0;
  await page.route('https://play.haskell.org/submit', async (route) => {
    requests++;
    await route.abort();
  });
  await page.goto(HEAPS);
  await expect(page.getByText('25 marks · tests not added yet')).toBeVisible();
  await expect(output(page)).toContainText('No tests for this paper yet');

  const attempts: Array<[string, () => Promise<void>]> = [
    ['Part I', () => page.getByRole('button', { name: 'Run Part I tests', exact: true }).click()],
    ['this paper', () => page.getByRole('button', { name: 'Run all parts' }).click()],
    [
      'Part II',
      async () => {
        await page.getByRole('navigation', { name: 'Exam parts' }).getByRole('button', { name: /^Part II\b/ }).click();
        await editor(page).click();
        await page.keyboard.press('Control+Enter');
      },
    ],
  ];
  for (const [scope, run] of attempts) {
    await run();
    await expect(output(page)).toContainText(`No tests for ${scope} yet`);
    await expect(output(page)).toContainText('Nothing was run');
    await expect(output(page)).not.toContainText(/tests passed|✓/);
  }
  expect(requests).toBe(0);
  expect((await progress(page, 'real-2013-binomial-heaps'))?.passedParts ?? []).toEqual([]);
});

test('choosing a part shows it without moving the workbench', async ({ page }) => {
  await page.goto('#/exams/real-2012-labelled-transition-systems');
  const nav = page.getByRole('navigation', { name: 'Exam parts' });
  const before = await nav.boundingBox();
  await nav.getByRole('button', { name: /^Part IV/ }).click();
  const heading = page.getByRole('heading', { name: 'Part IV: Composition' });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(nav.locator('[aria-current]')).toHaveText(/^Part IV/);
  await expect(page.getByRole('button', { name: 'Run Part IV tests' })).toBeVisible();
  expect(await nav.boundingBox()).toEqual(before);
  await expect(pdf(page)).toBeInViewport();
});

test('drafts, timer, reset and GHCi work, and practice papers keep their progress', async ({ page }) => {
  await page.route('https://play.haskell.org/submit', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ec: 0, ghcout: '', sout: '42\n', serr: '', timesecs: 0.1 }),
    }),
  );
  await page.goto('#/');
  const paper1 = { draftCode: '-- my paper 1 draft', passedParts: ['part-1'], remainingSeconds: 5000, lastUpdated: 1 };
  await page.evaluate(
    (saved) =>
      localStorage.setItem(
        'ihp:state:v1',
        JSON.stringify({ drills: {}, exams: { 'paper-1': saved }, ghciHistory: [] }),
      ),
    paper1,
  );
  await page.goto(HEAPS);
  await page.reload();

  await editor(page).click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.type('-- my heap draft\n');
  await page.getByRole('button', { name: 'Start timer' }).click();
  await expect(page.locator('.timer-readout')).toHaveText(/^02:59:5\d$/);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.reload();
  await expect(editor(page)).toContainText('-- my heap draft');
  await expect(page.locator('.timer-readout')).toHaveText(/^02:59:5\d$/);

  await page.getByRole('button', { name: 'Load in GHCi (:r)' }).click();
  const input = page.getByLabel('GHCi expression or command');
  await input.fill('rank t7');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('42');

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Reset skeleton' }).click();
  await expect(editor(page)).not.toContainText('-- my heap draft');
  await expect(editor(page)).toContainText('Starter code by Tony Field');
  expect(await progress(page, 'paper-1')).toEqual(paper1);

  await page.goto('#/exams');
  const row = page.locator('.paper-row').filter({ has: page.getByRole('heading', { name: 'Binomial Heaps' }) });
  await expect(row.getByRole('link', { name: 'Resume Binomial Heaps' })).toBeVisible();
});

test('without a PDF viewer, the link and the parts take the place of the PDF', async ({ page }) => {
  await stubPdfs(page, { viewer: false });
  await page.goto(HEAPS);
  await expect(openPdf(page)).toBeVisible();
  await expect(pdf(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Part III: Counting in binary' })).toBeAttached();
  await expect(page.getByText(/can’t show the whole PDF inside the page/)).toBeVisible();
});

test.describe('on a phone', () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('the Open PDF link and parts list are shown instead of an embedded PDF', async ({ page }) => {
    await page.goto(HEAPS);
    await expect(openPdf(page)).toBeInViewport({ ratio: 1 });
    await expect(pdf(page)).toHaveCount(0);
    await expect(page.getByText(/can’t show the whole PDF inside the page/)).toBeInViewport();

    const nav = page.getByRole('navigation', { name: 'Exam parts' });
    await nav.getByRole('button', { name: /^Part III/ }).tap();
    const heading = page.getByRole('heading', { name: 'Part III: Counting in binary' });
    await expect(heading).toBeInViewport({ ratio: 1 });
    const bar = (await nav.boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);

    await page.locator('.mobile-run-bar').getByRole('button', { name: 'Run Part III tests' }).tap();
    await expect(output(page)).toContainText('No tests for Part III yet');
  });
});
