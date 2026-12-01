import { expect, test } from '@playwright/test';

test('ghci: offline :browse, :doc, :i work with zero network calls', async ({ page }) => {
  let networkCalls = 0;
  await page.route('https://play.haskell.org/submit', async (route) => {
    networkCalls += 1;
    await route.abort();
  });

  await page.goto('#/ghci');
  const input = page.getByLabel('GHCi expression or command');

  await input.fill(':browse Data.Map');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('insertWith :: Ord k =>');

  await input.fill(':doc Data.Map.alter');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('Defined in Data.Map');

  await input.fill(':i <*>');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('infixl 4 <*>');

  expect(networkCalls).toBe(0);
});

test('ghci: live :t, :k, eval, and test harness pass via mocked play.haskell.org', async ({ page }) => {
  await page.route('https://play.haskell.org/submit', async (route) => {
    const post = route.request().postDataJSON() as { code: string; version: string };
    expect(post.version).toBe('9.8.4');

    if (post.code.includes('_ihpHole :: _')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ec: 1,
          ghcout: "Main.hs:5:12: error: Found type wildcard ‘_’ standing for ‘[Int] -> Int’",
          sout: '',
          serr: '',
          timesecs: 0.08,
        }),
      });
      return;
    }

    if (post.code.includes('_ihpKindHole :: Proxy')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ec: 1,
          ghcout: "Main.hs:5:16: error: Found type wildcard ‘_’ standing for ‘* -> * -> *’",
          sout: '',
          serr: '',
          timesecs: 0.07,
        }),
      });
      return;
    }

    if (post.code.includes('##DONE')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ec: 0,
          ghcout: '',
          sout: [
            '##PASS\ttoList visits in pre-order',
            '##PASS\tFoldable sum works via foldMap',
            '##PASS\tweightedSum on single node',
            '##PASS\tweightedSum on 3-level tree',
            '##DONE',
          ].join('\n'),
          serr: '',
          timesecs: 0.15,
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ec: 0,
        ghcout: '',
        sout: '42\n',
        serr: '',
        timesecs: 0.1,
      }),
    });
  });

  await page.goto('#/ghci');
  const input = page.getByLabel('GHCi expression or command');

  await input.fill(':t sum');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('sum :: [Int] -> Int');

  await input.fill(':k Either');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('Either :: * -> * -> *');

  // Test write-drill harness execution
  await page.goto('#/drills/trees-adts/trees-rose-foldable');
  await page.getByRole('button', { name: 'Run tests' }).click();
  await expect(page.getByText(/✓ 4 \/ 4 tests passed/i)).toBeVisible();
});
