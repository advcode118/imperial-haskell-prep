import { expect, test } from '@playwright/test';

const MOCK_OK = {
  ec: 0,
  ghcout: '',
  sout: '##DONE\n',
  serr: '',
  timesecs: 0.12,
};

test.beforeEach(async ({ page }) => {
  await page.route('https://play.haskell.org/submit', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_OK),
    });
  });
});

test('smoke: all primary routes render cleanly without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  // Home
  await page.goto('#/');
  await expect(page.getByRole('heading', { name: /Haskell Final Test Prep/i })).toBeVisible();
  await expect(page.getByText(/Wednesday 6 January 2027/i)).toBeVisible();
  await expect(page.getByRole('link', { name: /GHCi Workbench/i })).toBeVisible();

  // Technique
  await page.goto('#/technique');
  await expect(page.getByRole('heading', { name: /Exam Technique & Lexis Survival Guide/i })).toBeVisible();
  await expect(page.getByText(/combinedPalindrome/i).first()).toBeVisible();
  await expect(page.getByText(/setxkbmap us/i)).toBeVisible();

  // Drills index & topic filter
  await page.goto('#/drills');
  await expect(page.getByRole('heading', { name: /All COMP40009 Drills/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Random exam drill/i })).toBeVisible();

  // Multiple-choice drill interaction + persistence
  await page.goto('#/drills/map-set/map-insertwith-order');
  await page.getByRole('radio').first().click();
  await page.getByRole('button', { name: /Check answer/i }).click();
  await expect(page.getByText(/✓ Correct/i)).toBeVisible();

  // Write drill workbench
  await page.goto('#/drills/trees-adts/trees-rose-foldable');
  await expect(page.getByRole('heading', { name: /RoseTree Foldable/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Run tests/i })).toBeVisible();

  // Exams index + Paper 1 workbench
  await page.goto('#/exams');
  await expect(page.getByRole('heading', { name: /Timed Exam Papers/i })).toBeVisible();
  await expect(page.getByText(/Binomial Priority Forest Engine/i)).toBeVisible();

  await page.goto('#/exams/paper-1');
  await expect(page.getByRole('heading', { name: /Paper 1: Binomial Priority Forest Engine/i })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Part 4/i })).toBeVisible();
  await page.getByRole('tab', { name: /Part 4/i }).click();
  await expect(page.getByText(/Priority Job Scheduler/i)).toBeVisible();

  // Keyboard shortcuts modal (?) and Quick Jump (/)
  await page.goto('#/');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: /Keyboard shortcuts/i })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('/');
  await expect(page.getByRole('dialog', { name: /Quick jump/i })).toBeVisible();
  await page.keyboard.press('Escape');

  // Continue where you left off banner appears after visiting pages
  await expect(page.getByText(/Continue where you left off/i)).toBeVisible();

  expect(errors).toEqual([]);
});

test('responsive: mobile workbench switches panes via tabs', async ({ page }) => {
  await page.setViewportSize({ width: 420, height: 800 });
  await page.goto('#/ghci');
  await expect(page.getByRole('tab', { name: /Module Editor/i })).toBeVisible();
  await page.getByRole('tab', { name: /GHCi & Output/i }).click();
  await expect(page.getByLabel('GHCi expression or command')).toBeVisible();
});
