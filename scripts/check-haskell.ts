/**
 * Compiles and runs every Haskell program shipped in the content against a
 * local GHC 9.8.x, using the same hidden-test harness the site sends to
 * play.haskell.org (`##PASS` / `##FAIL` / `##ERROR` / `##DONE`).
 *
 *  - write/refactor drills: starter must compile; solution must pass every test.
 *  - ready exam papers: skeleton must compile with every part's tests;
 *    solution must pass every test of every part.
 *  - real past papers: the author's starter code must compile, with any unofficial
 *    tests. No solution is needed, and none may be committed.
 *
 * Needs `ghc` 9.8.x on PATH (or $GHC) with QuickCheck visible to it
 * (`cabal install --lib QuickCheck`). Set HASKELL_CHECK=skip to skip locally.
 * CI always runs it.
 */
import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import yaml from 'js-yaml';
import {
  validateDrill,
  validateExamPaper,
  validateRealPapers,
  isWriteOrRefactorDrill,
} from '../src/content/schema';
import { buildTestHarnessProgram, parseHarnessOutput, type HarnessTestSpec } from '../src/lib/harness';

const run = promisify(execFile);
const GHC = process.env.GHC ?? 'ghc';
const CONTENT = join(process.cwd(), 'src', 'content');

interface Job {
  label: string;
  source: string;
  tests: HarnessTestSpec[];
  extraImports: string[];
  /** 'compile' = must compile; 'pass' = must compile, run, and pass every test */
  mode: 'compile' | 'pass';
}

async function ghcVersion(): Promise<string | null> {
  try {
    const { stdout } = await run(GHC, ['--numeric-version']);
    return stdout.trim();
  } catch {
    return null;
  }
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
      tests: p.parts.flatMap((part) => part.tests),
      extraImports: Array.from(new Set(p.parts.flatMap((part) => part.extraImports ?? []))),
      mode: 'compile',
    });
  }
  return jobs;
}

async function runJob(job: Job, root: string, n: number): Promise<string | null> {
  const dir = join(root, `job${n}`);
  mkdirSync(dir);
  const { code } = buildTestHarnessProgram(job.source, job.tests, job.extraImports);
  writeFileSync(join(dir, 'Main.hs'), code);
  try {
    await run(GHC, ['-O0', '-v0', '-package', 'containers', '-outputdir', dir, '-o', join(dir, 'main'), join(dir, 'Main.hs')], {
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch (err) {
    const e = err as { stderr?: string; stdout?: string };
    return `compile error:\n${(e.stderr || e.stdout || String(err)).trim()}`;
  }
  if (job.mode === 'compile') return null;

  let sout = '';
  try {
    ({ stdout: sout } = await run(join(dir, 'main'), [], { timeout: 60_000, maxBuffer: 16 * 1024 * 1024 }));
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string };
    return `runtime failure:\n${(e.stderr ?? '').trim()}\n${(e.stdout ?? '').trim()}`;
  }
  const cases = parseHarnessOutput(sout);
  const problems: string[] = [];
  if (!sout.includes('##DONE')) problems.push('harness did not print ##DONE');
  if (cases.length !== job.tests.length) problems.push(`expected ${job.tests.length} results, got ${cases.length}`);
  for (const c of cases) {
    if (c.status === 'fail') problems.push(`FAIL ${c.name}: expected ${c.expected}, got ${c.actual}`);
    if (c.status === 'error') problems.push(`ERROR ${c.name}: ${c.message}`);
  }
  return problems.length ? problems.join('\n') : null;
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
  const version = await ghcVersion();
  if (!version) {
    console.error(
      `check:haskell: '${GHC}' not found. Install GHC 9.8.4 (ghcup install ghc 9.8.4) and QuickCheck ` +
        '(cabal install --lib QuickCheck), or set HASKELL_CHECK=skip to skip locally.',
    );
    process.exit(1);
  }
  if (!version.startsWith('9.8.')) {
    console.error(`check:haskell: need GHC 9.8.x, found ${version}`);
    process.exit(1);
  }

  const only = process.env.HASKELL_CHECK_ONLY;
  const jobs = collectJobs().filter((j) => !only || j.label.includes(only));
  const root = mkdtempSync(join(tmpdir(), 'ihp-check-'));
  const failures: Array<{ label: string; detail: string }> = [];
  let next = 0;
  const width = Math.max(1, Math.min(Number(process.env.HASKELL_CHECK_JOBS) || cpus().length, 8));
  console.log(`check:haskell: GHC ${version}, ${jobs.length} programs, ${width} workers`);

  await Promise.all(
    Array.from({ length: width }, async () => {
      while (next < jobs.length) {
        const n = next++;
        const job = jobs[n]!;
        const detail = await runJob(job, root, n);
        if (detail) {
          failures.push({ label: job.label, detail });
          console.log(`✕ ${job.label}`);
        } else {
          console.log(`✓ ${job.label}`);
        }
      }
    }),
  );
  rmSync(root, { recursive: true, force: true });

  if (failures.length) {
    console.error(`\n${failures.length} program(s) failed:`);
    for (const f of failures) console.error(`\n── ${f.label}\n${f.detail}`);
    process.exit(1);
  }
  console.log(`✓ all ${jobs.length} Haskell programs compile and pass on GHC ${version}`);
}

void main();
