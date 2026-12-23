import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubPdfs } from './real-papers';

const ROUTES: Array<{ name: string; hash: string; open?: string }> = [
  { name: 'Home', hash: '#/' },
  { name: 'GHCi', hash: '#/ghci' },
  { name: 'Technique', hash: '#/technique' },
  { name: 'Drills', hash: '#/drills' },
  { name: 'Write Drill', hash: '#/drills/trees-adts/trees-rose-foldable' },
  { name: 'Exams', hash: '#/exams' },
  { name: 'Paper 1', hash: '#/exams/paper-1' },
  { name: 'Paper 2', hash: '#/exams/paper-2' },
  { name: 'Paper 3', hash: '#/exams/paper-3' },
  { name: 'Paper 4', hash: '#/exams/paper-4' },
  { name: 'Paper 5', hash: '#/exams/paper-5' },
  { name: 'Paper 6', hash: '#/exams/paper-6' },
  { name: 'Real paper', hash: '#/exams/real-2013-binomial-heaps' },
  { name: 'Real paper with parts open', hash: '#/exams/real-2020-hamts', open: 'Parts and marks' },
  { name: 'Real paper with tests, parts open', hash: '#/exams/real-2023-clue-solving', open: 'Parts and marks' },
  { name: 'New Write Drill', hash: '#/drills/map-set/map-group-stable' },
  { name: 'New Predict Drill', hash: '#/drills/fam/fam-ziplist-predict' },
];

for (const theme of ['light', 'dark'] as const) {
  test.describe(`axe a11y (${theme} mode)`, () => {
    for (const route of ROUTES) {
      test(`${route.name} has no serious or critical axe violations`, async ({ page }) => {
        await page.addInitScript((t) => {
          localStorage.setItem('ihp:theme', t);
          document.documentElement.dataset.theme = t;
        }, theme);

        await stubPdfs(page);
        await page.goto(route.hash);
        await page.waitForSelector('#main-content h1');
        await expect(page.locator('.route-loading')).toHaveCount(0);

        if (route.open) {
          await page.getByRole('button', { name: route.open }).click();
        }

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();

        const severe = results.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        );

        expect(
          severe,
          `Violations on ${route.name} (${theme}):\n${JSON.stringify(
            severe.map((v) => ({
              id: v.id,
              impact: v.impact,
              help: v.help,
              nodes: v.nodes.map((n) => ({
                target: n.target,
                failureSummary: n.failureSummary,
              })),
            })),
            null,
            2,
          )}`,
        ).toEqual([]);
      });
    }
  });
}
