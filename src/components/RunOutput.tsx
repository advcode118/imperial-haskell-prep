import type { ReactNode } from 'react';
import type { SuiteRunResult, TestCaseResult } from '../lib/harness';
import type { RunResult } from '../lib/runner';

/** Failures come first: the pane is short, and they are what needs fixing. */
function TestCaseList({ cases }: { cases: TestCaseResult[] }) {
  const ordered = [
    ...cases.filter((c) => c.status !== 'pass'),
    ...cases.filter((c) => c.status === 'pass'),
  ];
  return (
    <>
      {ordered.map((tc, idx) => (
        <div
          key={`${tc.name}-${idx}`}
          className={`test-case ${tc.status === 'pass' ? 'test-case--pass' : 'test-case--fail'}`}
        >
          <div className="test-case-head">
            <span>
              {tc.status === 'pass' ? '✓ Pass' : tc.status === 'error' ? '! Error' : '✕ Fail'} —{' '}
              {tc.name}
            </span>
            <span
              className={`badge ${
                tc.status === 'pass' ? 'badge--good' : 'badge--bad'
              }`}
            >
              {tc.status === 'pass' ? 'PASS' : tc.status === 'error' ? 'ERROR' : 'FAIL'}
            </span>
          </div>
          {tc.status === 'fail' && (
            <div className="test-diff">
              <div className="test-diff-row test-diff-exp">Expected: {tc.expected}</div>
              <div className="test-diff-row test-diff-act">Actual:   {tc.actual}</div>
            </div>
          )}
          {tc.status === 'error' && (
            <div className="test-diff">
              <div className="test-diff-row test-diff-act">Exception: {tc.message}</div>
            </div>
          )}
        </div>
      ))}
    </>
  );
}

/** Shown instead of a result when there is nothing to run, so it can't look like a pass. */
export function NoTestsYet({ scope, attempted }: { scope: string; attempted: boolean }) {
  return (
    <div className="test-results" role="status" tabIndex={0}>
      <div className="test-summary test-summary--warn">
        <span>○ No tests for {scope} yet</span>
        {attempted && <span>Nothing was run</span>}
      </div>
      <p className="card-desc">
        Unofficial tests for {scope} have not been added yet, so nothing can be marked as passed.
        To check your work, load it in GHCi and compare it with the examples in the PDF.
      </p>
    </div>
  );
}

function SuiteTimeout({
  result,
  hasParts,
  caveat,
}: {
  result: SuiteRunResult;
  hasParts: boolean;
  caveat?: string;
}) {
  return (
    <div className="test-results" role="alert" tabIndex={0}>
      <div className="test-summary test-summary--warn">
        <span>! Time limit reached</span>
        <span>Nothing new marked as passed</span>
      </div>
      <p className="card-desc">
        {result.errorMessage}
        {hasParts && ' Try running one part at a time.'}
      </p>
      {caveat && <p className="card-desc">{caveat}</p>}
      {result.parts && (
        <>
          <p className="card-desc">The full run timed out, so each part was run separately:</p>
          <ul className="card-desc">
            {result.parts.map((p) => (
              <li key={p.label}>
                {p.label}: {p.timedOut ? '! timed out' : `${p.passed} / ${p.total} tests passed`}
              </li>
            ))}
          </ul>
        </>
      )}
      <TestCaseList cases={result.cases} />
    </div>
  );
}

export function SuiteRunOutput({
  result,
  runningMessage,
  hasParts = false,
  passedAction,
  untestedParts = [],
  caveat,
}: {
  result: SuiteRunResult | null;
  runningMessage: string | null;
  /** The suite belongs to a paper whose parts can be run one at a time. */
  hasParts?: boolean;
  /** Shown under the summary once every test passes, e.g. a link onwards. */
  passedAction?: ReactNode;
  /** Parts of the paper that have no tests, so a full run says nothing about them. */
  untestedParts?: string[];
  /** What the tests do and don't show, printed with the results. */
  caveat?: string;
}) {
  if (runningMessage) {
    return (
      <div className="test-results" role="status" aria-live="polite">
        <div className="test-summary test-summary--warn">
          <span>… {runningMessage}</span>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="test-results">
        <p className="card-desc">
          Press <kbd>Ctrl/Cmd + Enter</kbd> or click <strong>Run tests</strong> to evaluate against
          GHC 9.8.4.
        </p>
        {caveat && <p className="card-desc">{caveat}</p>}
      </div>
    );
  }

  if (result.runStatus === 'cancelled') {
    return (
      <div className="test-results" role="status">
        <div className="test-summary test-summary--warn">
          <span>• Cancelled</span>
          <span>Run aborted by user</span>
        </div>
      </div>
    );
  }

  if (result.runStatus === 'timeout') {
    return <SuiteTimeout result={result} hasParts={hasParts} caveat={caveat} />;
  }

  if (result.runStatus === 'rate-limited' || result.runStatus === 'network-error') {
    return (
      <div className="test-results" role="alert">
        <div className="test-summary test-summary--warn">
          <span>
            ! {result.runStatus === 'rate-limited' ? 'Rate-limited' : 'Playground unreachable'}
          </span>
        </div>
        <p className="card-desc">{result.errorMessage}</p>
      </div>
    );
  }

  if (result.runStatus === 'compile-error') {
    return (
      <div className="test-results" role="alert">
        <div className="test-summary test-summary--bad">
          <span>✕ Compile error (GHC 9.8.4)</span>
          <span>
            {result.diagnostics.length} diagnostic{result.diagnostics.length === 1 ? '' : 's'}
          </span>
        </div>
        <pre tabIndex={0}>{result.ghcout.trim() || 'Compilation failed.'}</pre>
      </div>
    );
  }

  return (
    <div className="test-results" role="status" aria-live="polite" tabIndex={0}>
      <div
        className={`test-summary ${
          result.allPassed ? 'test-summary--good' : 'test-summary--bad'
        }`}
      >
        <span>
          {result.allPassed ? '✓' : '✕'} {result.passed} / {result.total} tests passed
        </span>
        <span>{result.timesecs.toFixed(2)}s</span>
      </div>

      {result.allPassed && passedAction}

      {caveat && <p className="card-desc">{caveat}</p>}

      {untestedParts.length > 0 && (
        <p className="card-desc">○ No tests added yet for {untestedParts.join(', ')}.</p>
      )}

      <TestCaseList cases={result.cases} />

      {result.cases.length === 0 && (result.serr || result.ghcout) && (
        <pre>{[result.ghcout, result.serr].filter(Boolean).join('\n')}</pre>
      )}
    </div>
  );
}

export function MainRunOutput({
  result,
  runningMessage,
}: {
  result: RunResult | null;
  runningMessage: string | null;
}) {
  if (runningMessage) {
    return (
      <div className="test-results" role="status" aria-live="polite">
        <div className="test-summary test-summary--warn">
          <span>… {runningMessage}</span>
        </div>
      </div>
    );
  }
  if (!result) {
    return (
      <div className="test-results">
        <p className="card-desc">
          Click <strong>Run main</strong> or press <kbd>Ctrl/Cmd + Enter</kbd> in the editor to
          compile and execute <code>main</code> on GHC 9.8.4.
        </p>
      </div>
    );
  }
  if (result.status === 'cancelled') {
    return (
      <div className="test-results">
        <div className="test-summary test-summary--warn">
          <span>• Cancelled</span>
        </div>
      </div>
    );
  }
  if (
    result.status === 'timeout' ||
    result.status === 'rate-limited' ||
    result.status === 'network-error'
  ) {
    return (
      <div className="test-results" role="alert">
        <div className="test-summary test-summary--warn">
          <span>
            !{' '}
            {result.status === 'timeout'
              ? 'Time limit reached'
              : result.status === 'rate-limited'
                ? 'Rate-limited'
                : 'Unreachable'}
          </span>
        </div>
        <p className="card-desc">{result.errorMessage}</p>
      </div>
    );
  }
  if (result.status === 'compile-error') {
    return (
      <div className="test-results" role="alert">
        <div className="test-summary test-summary--bad">
          <span>✕ Compile error</span>
          <span>{result.timesecs.toFixed(2)}s</span>
        </div>
        <pre>{result.ghcout.trim()}</pre>
      </div>
    );
  }

  return (
    <div className="test-results" role="status" aria-live="polite">
      <div
        className={`test-summary ${
          result.status === 'ok' ? 'test-summary--good' : 'test-summary--bad'
        }`}
      >
        <span>
          {result.status === 'ok' ? '✓ Exited 0' : `✕ Runtime exit ${result.ec}`}
        </span>
        <span>{result.timesecs.toFixed(2)}s</span>
      </div>
      {result.sout && <pre>{result.sout}</pre>}
      {result.serr && <pre className="repl-out--err">{result.serr}</pre>}
      {result.ghcout.trim() && (
        <details className="disclosure">
          <summary>GHC compiler warnings / notes</summary>
          <div className="disclosure-body">
            <pre>{result.ghcout.trim()}</pre>
          </div>
        </details>
      )}
    </div>
  );
}
