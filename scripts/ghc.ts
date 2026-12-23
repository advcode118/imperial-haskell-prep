/** Compiles and runs harness programs with a local GHC. Shared by the check scripts. */
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  buildTestHarnessProgram,
  parseHarnessOutput,
  type HarnessTestSpec,
  type TestCaseResult,
} from '../src/lib/harness';

const run = promisify(execFile);
const GHC = process.env.GHC ?? 'ghc';

export interface HarnessProgram {
  source: string;
  tests: HarnessTestSpec[];
  extraImports: string[];
}

export type HarnessOutcome = { cases: TestCaseResult[]; problem?: undefined } | { problem: string };

/** Exits unless GHC 9.8.x is available. */
export async function requireGhc(script: string): Promise<string> {
  let version: string;
  try {
    version = (await run(GHC, ['--numeric-version'])).stdout.trim();
  } catch {
    console.error(
      `${script}: '${GHC}' not found. Install GHC 9.8.4 (ghcup install ghc 9.8.4) and QuickCheck ` +
        '(cabal install --lib QuickCheck), or set HASKELL_CHECK=skip to skip check:haskell locally.',
    );
    process.exit(1);
  }
  if (!version.startsWith('9.8.')) {
    console.error(`${script}: need GHC 9.8.x, found ${version}`);
    process.exit(1);
  }
  return version;
}

/** Returns the compile error, or null. */
export async function compileHarness(program: HarnessProgram, dir: string): Promise<string | null> {
  mkdirSync(dir, { recursive: true });
  const { code } = buildTestHarnessProgram(program.source, program.tests, program.extraImports);
  writeFileSync(join(dir, 'Main.hs'), code);
  try {
    await run(GHC, ['-O0', '-v0', '-package', 'containers', '-outputdir', dir, '-o', join(dir, 'main'), join(dir, 'Main.hs')], {
      maxBuffer: 16 * 1024 * 1024,
    });
    return null;
  } catch (err) {
    const e = err as { stderr?: string; stdout?: string };
    return `compile error:\n${(e.stderr || e.stdout || String(err)).trim()}`;
  }
}

/** Compiles and runs. A `problem` means the harness did not report on every test. */
export async function runHarness(program: HarnessProgram, dir: string): Promise<HarnessOutcome> {
  const compileError = await compileHarness(program, dir);
  if (compileError) return { problem: compileError };
  let sout = '';
  try {
    ({ stdout: sout } = await run(join(dir, 'main'), [], { timeout: 60_000, maxBuffer: 16 * 1024 * 1024 }));
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string };
    return { problem: `runtime failure:\n${(e.stderr ?? '').trim()}\n${(e.stdout ?? '').trim()}` };
  }
  const cases = parseHarnessOutput(sout);
  if (!sout.includes('##DONE')) return { problem: 'harness did not print ##DONE' };
  if (cases.length !== program.tests.length) {
    return { problem: `expected ${program.tests.length} results, got ${cases.length}` };
  }
  return { cases };
}

/** One line per test that did not pass. */
export function failures(cases: TestCaseResult[]): string[] {
  return cases.flatMap((c) =>
    c.status === 'fail'
      ? [`FAIL ${c.name}: expected ${c.expected}, got ${c.actual}`]
      : c.status === 'error'
        ? [`ERROR ${c.name}: ${c.message}`]
        : [],
  );
}

/** Runs `work` over the items, several at once (HASKELL_CHECK_JOBS, or one per CPU up to 8). */
export async function inParallel<T>(items: T[], work: (item: T, index: number) => Promise<void>): Promise<void> {
  const width = Math.max(1, Math.min(Number(process.env.HASKELL_CHECK_JOBS) || cpus().length, 8));
  let next = 0;
  await Promise.all(
    Array.from({ length: width }, async () => {
      while (next < items.length) {
        const n = next++;
        await work(items[n]!, n);
      }
    }),
  );
}
