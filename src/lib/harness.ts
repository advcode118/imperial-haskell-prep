import { assembleProgram, type AssembledProgram } from './haskell';
import { TIMEOUT_MESSAGE, runHaskell, type GhcDiagnostic, type RunStatus } from './runner';

export interface HarnessTestSpec {
  name: string;
  /** 'eq' compares expr == expected; 'quickcheck' runs Test.QuickCheck.quickCheckResult expr */
  kind?: 'eq' | 'quickcheck';
  expr: string;
  expected?: string;
  /** For a question worth only bonus marks: it runs, but its part can pass without it. */
  bonus?: boolean;
}

export interface TestCaseResult {
  name: string;
  status: 'pass' | 'fail' | 'error';
  expected?: string;
  actual?: string;
  message?: string;
}

export interface SuiteRunResult {
  runStatus: RunStatus;
  cases: TestCaseResult[];
  passed: number;
  total: number;
  allPassed: boolean;
  ghcout: string;
  serr: string;
  errorMessage?: string;
  diagnostics: GhcDiagnostic[];
  timesecs: number;
  /** Set when a full-paper run fell back to one request per part. */
  parts?: PartRunSummary[];
}

export interface PartRunSummary {
  label: string;
  passed: number;
  total: number;
  timedOut: boolean;
}

export interface PaperPartSpec {
  id: string;
  label: string;
  tests: HarnessTestSpec[];
  extraImports?: string[];
}

function escapeHsString(s: string): string {
  return JSON.stringify(s);
}

/**
 * Builds a self-contained test harness using only base + QuickCheck (when needed)
 * that emits tab-delimited `##PASS`, `##FAIL`, `##ERROR`, and `##DONE` lines.
 */
export function buildTestHarnessProgram(
  userSource: string,
  tests: HarnessTestSpec[],
  extraImports: string[] = [],
): AssembledProgram {
  const usesQc = tests.some((t) => t.kind === 'quickcheck');

  const harnessImports = [
    'import qualified Control.Exception as IHPEx',
    ...(usesQc ? ['import qualified Test.QuickCheck as IHPQC'] : []),
    ...extraImports,
  ];

  const runnerCalls = tests.map((t) => {
    const label = escapeHsString(t.name);
    if (t.kind === 'quickcheck') {
      return `  _ihpRunQC ${label} (${t.expr})`;
    }
    const exp = t.expected ?? 'True';
    return `  _ihpRunEq ${label} (${exp}) (${t.expr})`;
  });

  const qcHelper = usesQc
    ? [
        '{-# NOINLINE _ihpRunQC #-}',
        '_ihpRunQC :: IHPQC.Testable prop => String -> prop -> IO ()',
        '_ihpRunQC name prop = do',
        '  res <- IHPEx.try (IHPQC.quickCheckWithResult (IHPQC.stdArgs { IHPQC.chatty = False }) prop) :: IO (Either IHPEx.SomeException IHPQC.Result)',
        '  case res of',
        '    Left err -> putStrLn $ "##ERROR\\t" ++ name ++ "\\t" ++ _ihpOneLine (show err)',
        '    Right r -> if IHPQC.isSuccess r',
        '      then putStrLn $ "##PASS\\t" ++ name',
        '      else putStrLn $ "##FAIL\\t" ++ name ++ "\\tProperty holds\\t" ++ _ihpOneLine (IHPQC.output r)',
      ]
    : [];

  const epilogue = [
    '_ihpOneLine :: String -> String',
    '_ihpOneLine = unwords . lines . map (\\c -> if c == \'\\t\' then \' \' else c)',
    '',
    // NOINLINE keeps compile time down: the playground stops a run after about
    // 5 seconds, compilation included.
    '{-# NOINLINE _ihpRunEq #-}',
    '_ihpRunEq :: (Eq a, Show a) => String -> a -> a -> IO ()',
    '_ihpRunEq name expected actual = do',
    '  res <- IHPEx.try (do',
    '    let ok = expected == actual',
    '    let expStr = show expected',
    '    let actStr = show actual',
    '    _ <- IHPEx.evaluate (length expStr + length actStr)',
    '    _ <- IHPEx.evaluate ok',
    '    return (ok, expStr, actStr)',
    '    ) :: IO (Either IHPEx.SomeException (Bool, String, String))',
    '  case res of',
    '    Left err -> putStrLn $ "##ERROR\\t" ++ name ++ "\\t" ++ _ihpOneLine (show err)',
    '    Right (True, _, _) -> putStrLn $ "##PASS\\t" ++ name',
    '    Right (False, expStr, actStr) -> putStrLn $ "##FAIL\\t" ++ name ++ "\\t" ++ _ihpOneLine expStr ++ "\\t" ++ _ihpOneLine actStr',
    '',
    ...qcHelper,
    '',
    'main :: IO ()',
    'main = do',
    ...(runnerCalls.length > 0 ? runnerCalls : ['  return ()']),
    '  putStrLn "##DONE"',
  ].join('\n');

  return assembleProgram({
    userSource,
    extraImports: harnessImports,
    stripUserMain: true,
    epilogue,
  });
}

export function parseHarnessOutput(sout: string): TestCaseResult[] {
  const results: TestCaseResult[] = [];
  const lines = sout.replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    if (line.startsWith('##PASS\t')) {
      const [, name = 'Test'] = line.split('\t');
      results.push({ name, status: 'pass' });
    } else if (line.startsWith('##FAIL\t')) {
      const [, name = 'Test', expected = '', actual = ''] = line.split('\t');
      results.push({ name, status: 'fail', expected, actual });
    } else if (line.startsWith('##ERROR\t')) {
      const [, name = 'Test', message = 'Runtime exception'] = line.split('\t');
      results.push({ name, status: 'error', message });
    }
  }
  return results;
}

/**
 * Whether these results pass a part: every test reported, and every test that is
 * not a bonus one passed. A part without required tests needs all it has.
 */
export function passesPart(tests: HarnessTestSpec[], cases: TestCaseResult[]): boolean {
  if (tests.length === 0 || cases.length !== tests.length) return false;
  // A whole-paper run names each case "[Part N] <test>"; a single-part run uses the bare name.
  const bare = (name: string) => name.replace(/^\[[^\]]*\] /, '');
  const bonus = new Set(tests.filter((t) => t.bonus).map((t) => bare(t.name)));
  // A part whose tests are all bonus needs all of them.
  const allBonus = bonus.size === tests.length;
  return cases.every((c) => c.status === 'pass' || (!allBonus && bonus.has(bare(c.name))));
}

export async function runTestSuite(opts: {
  userSource: string;
  tests: HarnessTestSpec[];
  extraImports?: string[];
  signal?: AbortSignal;
  onStatus?: (message: string) => void;
}): Promise<SuiteRunResult> {
  const assembled = buildTestHarnessProgram(
    opts.userSource,
    opts.tests,
    opts.extraImports,
  );

  const raw = await runHaskell(assembled.code, {
    // Tests compare results, not speed. O0 compiles large papers far faster,
    // which leaves room under the playground's limit of about 5 seconds.
    opt: 'O0',
    signal: opts.signal,
    lineOffset: assembled.lineOffset,
    maxUserLine: assembled.maxUserLine,
    onStatus: opts.onStatus,
  });

  if (raw.status !== 'ok' && raw.status !== 'runtime-error') {
    return {
      runStatus: raw.status,
      cases: [],
      passed: 0,
      total: opts.tests.length,
      allPassed: false,
      ghcout: raw.ghcout,
      serr: raw.serr,
      errorMessage: raw.errorMessage,
      diagnostics: raw.diagnostics,
      timesecs: raw.timesecs,
    };
  }

  const cases = parseHarnessOutput(raw.sout);
  const passed = cases.filter((c) => c.status === 'pass').length;
  const total = opts.tests.length;

  return {
    runStatus: raw.status,
    cases,
    passed,
    total,
    allPassed: total > 0 && cases.length === total && passed === total,
    ghcout: raw.ghcout,
    serr: raw.serr,
    errorMessage: raw.errorMessage,
    diagnostics: raw.diagnostics,
    timesecs: raw.timesecs,
  };
}

/**
 * Runs every part of a paper in one request. If the playground stops that run
 * at its time limit, runs each part as its own request (spaced by the site
 * rate limiter) and merges the results into what one combined run would give:
 * a compile error in any part is the whole result, and a crash hides every
 * test after it. If a part still times out the merged status is 'timeout', so
 * no part counts as passed, but the finished parts' results are kept.
 */
export async function runPaperSuite(opts: {
  userSource: string;
  parts: PaperPartSpec[];
  signal?: AbortSignal;
  onStatus?: (message: string) => void;
}): Promise<{ result: SuiteRunResult; passedPartIds: string[] }> {
  const { userSource, signal, onStatus } = opts;
  const parts = opts.parts.map((p) => ({
    id: p.id,
    label: p.label,
    tests: p.tests.map((t) => ({ ...t, name: `[${p.label}] ${t.name}` })),
  }));
  // Separate runs use the same imports, so user code sees the same names in scope.
  const extraImports = Array.from(new Set(opts.parts.flatMap((p) => p.extraImports ?? [])));
  const total = parts.reduce((n, p) => n + p.tests.length, 0);

  const finish = (result: SuiteRunResult) => ({
    result,
    passedPartIds:
      result.runStatus === 'ok'
        ? parts
            .filter((p) => {
              const cases = result.cases.filter((c) => c.name.startsWith(`[${p.label}] `));
              return passesPart(p.tests, cases);
            })
            .map((p) => p.id)
        : [],
  });

  const combined = await runTestSuite({
    userSource,
    tests: parts.flatMap((p) => p.tests),
    extraImports,
    signal,
    onStatus,
  });
  if (combined.runStatus !== 'timeout') return finish(combined);

  const runs: SuiteRunResult[] = [];
  const summaries: PartRunSummary[] = [];
  for (const [i, part] of parts.entries()) {
    const progress = `Full run timed out; running parts separately… ${part.label} (${i + 1} of ${parts.length})`;
    onStatus?.(progress);
    const run = await runTestSuite({
      userSource,
      tests: part.tests,
      extraImports,
      signal,
      onStatus: (s) => onStatus?.(`${progress}: ${s}`),
    });
    if (
      run.runStatus === 'cancelled' ||
      run.runStatus === 'compile-error' ||
      run.runStatus === 'network-error' ||
      run.runStatus === 'rate-limited'
    ) {
      return finish({ ...run, total });
    }
    runs.push(run);
    summaries.push({
      label: part.label,
      passed: run.passed,
      total: run.total,
      timedOut: run.runStatus === 'timeout',
    });
    if (run.runStatus === 'runtime-error') break;
  }

  const cases = runs.flatMap((r) => r.cases);
  const passed = cases.filter((c) => c.status === 'pass').length;
  const runStatus: RunStatus = summaries.some((s) => s.timedOut)
    ? 'timeout'
    : (runs.at(-1)?.runStatus ?? 'ok');
  const joinText = (key: 'ghcout' | 'serr') =>
    Array.from(new Set(runs.map((r) => r[key].trim()).filter(Boolean))).join('\n');

  return finish({
    runStatus,
    cases,
    passed,
    total,
    allPassed: runStatus === 'ok' && total > 0 && cases.length === total && passed === total,
    ghcout: joinText('ghcout'),
    serr: joinText('serr'),
    errorMessage: runStatus === 'timeout' ? TIMEOUT_MESSAGE : undefined,
    // Every part compiles the same module, so each run repeats the same warnings.
    diagnostics: runs.find((r) => r.runStatus !== 'timeout')?.diagnostics ?? [],
    timesecs: runs.reduce((n, r) => n + r.timesecs, 0),
    parts: summaries,
  });
}
