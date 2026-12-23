/**
 * Local only, never in CI: checks our unofficial tests for the real past papers
 * against solutions kept OUTSIDE this repository. The author does not publish any,
 * so none may be committed or shown on the site.
 *
 *   PRIVATE_SOLUTIONS_DIR=/path/outside/repo npm run check:real-solutions
 *   ... npm run check:real-solutions -- --playground=2
 *
 * The directory holds <paper id>.hs files. Each must pass every test, as a whole
 * paper and one part at a time. --playground=N also sends the whole-paper suite to
 * play.haskell.org N times, as the site does, and prints the server's times.
 * --only=TEXT keeps to the papers whose id contains TEXT (or one of several, split by commas).
 */
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import yaml from 'js-yaml';
import { validateRealPapers } from '../src/content/schema';
import { runPaperSuite } from '../src/lib/harness';
import { failures, inParallel, requireGhc, runHarness, type HarnessProgram } from './ghc';

/** The playground stops a run at about 5 s; keep well clear of it. */
const MAX_SERVER_SECONDS = 3.5;

async function main(): Promise<void> {
  const setting = process.env.PRIVATE_SOLUTIONS_DIR;
  if (!setting || !existsSync(setting)) {
    console.error('Set PRIVATE_SOLUTIONS_DIR to a directory of <paper id>.hs files outside this repository.');
    process.exit(1);
  }
  const dir = realpathSync(setting);
  if (!relative(realpathSync(process.cwd()), dir).startsWith('..')) {
    console.error('PRIVATE_SOLUTIONS_DIR must be outside this repository.');
    process.exit(1);
  }
  const option = (name: string) =>
    process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const rounds = Number(option('playground') ?? 0);
  const only = option('only')?.split(',');
  const version = await requireGhc('check:real-solutions');

  const raw = yaml.load(readFileSync('src/content/real-papers/papers.yaml', 'utf8'));
  const papers = validateRealPapers(raw)
    .map((p) => ({ id: p.id, parts: p.parts.filter((part) => part.tests.length > 0) }))
    .filter((p) => p.parts.length > 0 && (!only || only.some((text) => p.id.includes(text))));
  let failed = false;
  const report = (label: string, problem: string) => {
    if (problem) failed = true;
    console.log(problem ? `✕ ${label}\n${problem}` : `✓ ${label}`);
  };

  const sources = new Map<string, string>();
  const jobs: Array<HarnessProgram & { label: string }> = [];
  for (const p of papers) {
    const file = join(dir, `${p.id}.hs`);
    if (!existsSync(file)) {
      report(p.id, 'no private solution found');
      continue;
    }
    const source = readFileSync(file, 'utf8');
    sources.set(p.id, source);
    jobs.push({
      label: `${p.id}, whole paper`,
      source,
      tests: p.parts.flatMap((part) => part.tests),
      extraImports: Array.from(new Set(p.parts.flatMap((part) => part.extraImports ?? []))),
    });
    for (const part of p.parts) {
      jobs.push({ label: `${p.id}, ${part.label}`, source, tests: part.tests, extraImports: part.extraImports ?? [] });
    }
  }

  console.log(`GHC ${version}, ${jobs.length} programs`);
  const root = mkdtempSync(join(tmpdir(), 'ihp-real-'));
  // The playground part mostly waits on the network, so it runs alongside the compiles.
  await Promise.all([
    inParallel(jobs, async (job, n) => {
      const outcome = await runHarness(job, join(root, `job${n}`));
      report(`${job.label} (${job.tests.length} tests)`, outcome.problem ?? failures(outcome.cases).join('\n'));
    }),
    (async () => {
      for (let round = 1; round <= rounds; round++) {
        for (const p of papers) {
          const userSource = sources.get(p.id);
          if (userSource === undefined) continue;
          const { result: r } = await runPaperSuite({ userSource, parts: p.parts });
          const problem = !r.allPassed
            ? [r.runStatus, r.errorMessage, r.ghcout.slice(0, 2000), ...failures(r.cases)].filter(Boolean).join('\n')
            : r.parts
              ? 'the whole-paper run timed out, so its parts were run separately'
              : r.timesecs > MAX_SERVER_SECONDS
                ? `too slow: over ${MAX_SERVER_SECONDS} s`
                : '';
          report(`playground run ${round}: ${p.id}, ${r.passed}/${r.total}, ${r.timesecs.toFixed(2)} s`, problem);
        }
      }
    })(),
  ]);
  rmSync(root, { recursive: true, force: true });
  if (failed) process.exit(1);
}

void main();
