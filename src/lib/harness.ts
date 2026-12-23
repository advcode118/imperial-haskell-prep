import { assembleProgram, type AssembledProgram } from './haskell';
import { runHaskell, type GhcDiagnostic, type RunStatus } from './runner';

export interface HarnessTestSpec {
  name: string;
  /** 'eq' compares expr == expected; 'quickcheck' runs Test.QuickCheck.quickCheckResult expr */
  kind?: 'eq' | 'quickcheck';
  expr: string;
  expected?: string;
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
    opt: 'O1',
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
    allPassed: cases.length === total && passed === total,
    ghcout: raw.ghcout,
    serr: raw.serr,
    errorMessage: raw.errorMessage,
    diagnostics: raw.diagnostics,
    timesecs: raw.timesecs,
  };
}
