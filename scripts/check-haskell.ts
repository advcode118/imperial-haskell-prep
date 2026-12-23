/**
 * Compiles and runs every Haskell program shipped in the content against a
 * local GHC 9.8.x, using the same hidden-test harness the site sends to
 * play.haskell.org (`##PASS` / `##FAIL` / `##ERROR` / `##DONE`).
 *
 *  - write/refactor drills: starter must compile; solution must pass every test.
 *  - ready exam papers: skeleton must compile with every part's tests;
 *    solution must pass every test of every part.
 *  - real past papers: the author's starter code must compile with our unofficial
 *    tests, every test must report a result, and no part may pass untouched. No
 *    solution is needed, and none may be committed (see check-real-solutions.ts).
 *
 * Needs `ghc` 9.8.x on PATH (or $GHC) with QuickCheck visible to it
 * (`cabal install --lib QuickCheck`). Set HASKELL_CHECK=skip to skip locally.
 * CI always runs it.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import yaml from 'js-yaml';
import {
  validateDrill,
  validateExamPaper,
  validateRealPapers,
  isWriteOrRefactorDrill,
} from '../src/content/schema';
import { compileHarness, failures, inParallel, requireGhc, runHarness, type HarnessProgram } from './ghc';

const CONTENT = join(process.cwd(), 'src', 'content');

interface Job extends HarnessProgram {
  label: string;
  /**
   * 'compile' = must compile; 'pass' = must compile, run, and pass every test;
   * 'untouched' = must compile and run, with no part passing.
   */
  mode: 'compile' | 'pass' | 'untouched';
}

function loadYaml(path: string): unknown {
  return yaml.load(readFileSync(path, 'utf8'));
}

function collectJobs(): Job[] {
  const jobs: Job[] = [];
  const drillDir = join(CONTENT, 'drills');
  for (const file of readdirSync(drillDir).filter((f) => f.endsWith('.yaml')).sort()) {
    const raw = loadYaml(join(drillDir, file)) as { drills: unknown[] };
    raw.drills.forEach((item, idx) => {
      const d = validateDrill(item, `${file}#${idx}`);
      if (!isWriteOrRefactorDrill(d)) return;
      const extraImports = d.extraImports ?? [];
      jobs.push({ label: `drill ${d.id} (starter)`, source: d.starterCode, tests: d.tests, extraImports, mode: 'compile' });
      jobs.push({ label: `drill ${d.id} (solution)`, source: d.solutionCode, tests: d.tests, extraImports, mode: 'pass' });
    });
  }
  const examDir = join(CONTENT, 'exams');
  for (const file of readdirSync(examDir).filter((f) => /^paper\d+\.yaml$/.test(f)).sort()) {
    const p = validateExamPaper(loadYaml(join(examDir, file)), file);
    if (p.status !== 'ready') continue;
    const tests = p.parts.flatMap((part) => part.tests.map((t) => ({ ...t, name: `[${part.label}] ${t.name}` })));
    const extraImports = Array.from(new Set(p.parts.flatMap((part) => part.extraImports ?? [])));
    jobs.push({ label: `${p.id} (skeleton)`, source: p.skeletonCode, tests, extraImports, mode: 'compile' });
    jobs.push({ label: `${p.id} (solution)`, source: p.solutionCode, tests, extraImports, mode: 'pass' });
  }
  const realDir = join(CONTENT, 'real-papers');
  for (const p of validateRealPapers(loadYaml(join(realDir, 'papers.yaml')))) {
    jobs.push({
      label: `${p.id} (starter)`,
      source: readFileSync(join(realDir, 'starters', `${p.id}.hs`), 'utf8'),
      tests: p.parts.flatMap((part) => part.tests.map((t) => ({ ...t, name: `[${part.label}] ${t.name}` }))),
      extraImports: Array.from(new Set(p.parts.flatMap((part) => part.extraImports ?? []))),
      mode: 'untouched',
    });
  }
  return jobs;
}

async function runJob(job: Job, dir: string): Promise<string | null> {
  if (job.mode === 'compile') return compileHarness(job, dir);
  const outcome = await runHarness(job, dir);
  if (outcome.problem !== undefined) return outcome.problem;
  if (job.mode === 'pass') return failures(outcome.cases).join('\n') || null;

  // Bonus tests don't count towards a part, so they can't make up for a missing failure.
  const bonus = new Set(job.tests.filter((t) => t.bonus).map((t) => t.name));
  const required = outcome.cases.filter((c) => !bonus.has(c.name));
  const partOf = (name: string) => /^\[(.*?)\]/.exec(name)?.[1] ?? '';
  const failing = new Set(required.filter((c) => c.status !== 'pass').map((c) => partOf(c.name)));
  const passing = new Set(required.map((c) => partOf(c.name)).filter((part) => !failing.has(part)));
  return passing.size ? `untouched starter passes all of ${[...passing].join(', ')}` : null;
}

async function main(): Promise<void> {
  if (process.env.HASKELL_CHECK === 'skip') {
    if (process.env.CI) {
      console.error('check:haskell: HASKELL_CHECK=skip is not allowed in CI.');
      process.exit(1);
    }
    console.log('check:haskell skipped (HASKELL_CHECK=skip). CI always runs it.');
    return;
  }
  const version = await requireGhc('check:haskell');
  const only = process.env.HASKELL_CHECK_ONLY;
  const jobs = collectJobs().filter((j) => !only || j.label.includes(only));
  const root = mkdtempSync(join(tmpdir(), 'ihp-check-'));
  const failed: Array<{ label: string; detail: string }> = [];
  console.log(`check:haskell: GHC ${version}, ${jobs.length} programs`);

  await inParallel(jobs, async (job, n) => {
    const detail = await runJob(job, join(root, `job${n}`));
    if (detail) failed.push({ label: job.label, detail });
    console.log(`${detail ? '✕' : '✓'} ${job.label}`);
  });
  rmSync(root, { recursive: true, force: true });

  if (failed.length) {
    console.error(`\n${failed.length} program(s) failed:`);
    for (const f of failed) console.error(`\n── ${f.label}\n${f.detail}`);
    process.exit(1);
  }
  console.log(`✓ all ${jobs.length} Haskell programs behave as expected on GHC ${version}`);
}

void main();
