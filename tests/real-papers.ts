import type { Page } from '@playwright/test';

/** id, title, maximum mark, and the marks shown for each part, as in the PDFs. */
export const REAL_PAPERS: Array<[id: string, title: string, total: number, parts: string[]]> = [
  ['real-2025-parsing', 'Recursive-Descent Parsing', 30, ['8 marks', '15 marks', '7 marks']],
  ['real-2024-symbolic-integration', 'Symbolic Integration', 30, ['13 marks', '7 marks', '10 marks']],
  ['real-2023-clue-solving', 'Cryptic Clue Solving', 30, ['7 marks', '10 marks', '13 marks', 'no marks']],
  ['real-2022-supercombinators', 'Supercombinators', 30, ['5 marks', '9 marks', '16 marks']],
  ['real-2021-graph-colouring', 'Graph Colouring and Register Allocation', 30, ['10 marks', '8 marks', '10 marks', '2 marks', 'no marks']],
  ['real-2020-hamts', 'Hash Array Mapped Tries', 30, ['12 marks + 1 bonus', '10 marks', '8 marks']],
  ['real-2019-sat-solving', 'SAT Solving', 25, ['5 marks', '11 marks', '9 marks', '2 bonus']],
  ['real-2018-constant-propagation', 'Constant Propagation', 30, ['14 marks', '13 marks', '3 marks', 'no marks']],
  ['real-2017-decision-trees', 'Decision Trees', 30, ['14 marks', '5 marks', '9 marks', '2 marks']],
  ['real-2016-xml', 'XML and XSL Transformations', 30, ['12 marks', '12 marks', '6 marks']],
  ['real-2015-memoisation', 'Functions, Procedures and Memoisation', 30, ['8 marks', '12 marks', '8 marks', '2 marks']],
  ['real-2014-regular-expressions', 'Regular Expressions and Finite Automata', 25, ['4 marks', '11 marks', '8 marks', '2 marks']],
  ['real-2013-binomial-heaps', 'Binomial Heaps', 25, ['4 marks', '18 marks', '3 marks']],
  ['real-2012-labelled-transition-systems', 'Labelled Transition Systems', 30, ['8 marks', '11 marks', '9 marks', '4 marks', 'no marks']],
  ['real-2011-type-inference', 'Polymorphic Type Inference', 30, ['8 marks', '10 marks', '10 marks', '2 marks + 1 bonus']],
  ['real-2010-suffix-trees', 'Suffix Trees', 25, ['12 marks', '8 marks + 1 bonus', '4 marks', '1 mark']],
  ['real-2009-bdds', 'Binary Decision Diagrams', 25, ['10 marks', '7 marks', '6 marks', '2 marks']],
];

/** The papers with unofficial tests so far. Every part of each has some. */
export const TESTED_PAPERS = [
  'real-2025-parsing',
  'real-2024-symbolic-integration',
  'real-2023-clue-solving',
  'real-2022-supercombinators',
  'real-2021-graph-colouring',
  'real-2013-binomial-heaps',
  'real-2016-xml',
  'real-2015-memoisation',
  'real-2014-regular-expressions',
  'real-2012-labelled-transition-systems',
  'real-2011-type-inference',
  'real-2010-suffix-trees',
  'real-2009-bdds',
  'real-2017-decision-trees',
  'real-2018-constant-propagation',
  'real-2019-sat-solving',
  'real-2020-hamts',
];

/**
 * Tests never contact Imperial: a stub page stands in for each PDF. Headless
 * Chromium has no PDF viewer, so `viewer` decides what the browser reports.
 */
export async function stubPdfs(page: Page, { viewer = true } = {}): Promise<void> {
  await page.route('https://www.doc.ic.ac.uk/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>Stub PDF</title><main><h1>Stub PDF</h1></main></html>',
    }),
  );
  await page.addInitScript((enabled) => {
    Object.defineProperty(Navigator.prototype, 'pdfViewerEnabled', { get: () => enabled });
  }, viewer);
}
