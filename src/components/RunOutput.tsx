import type { SuiteRunResult } from '../lib/harness';
import type { RunResult } from '../lib/runner';

export function SuiteRunOutput({
  result,
  runningMessage,
}: {
  result: SuiteRunResult | null;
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
          Press <kbd>Ctrl/Cmd + Enter</kbd> or click <strong>Run tests</strong> to evaluate against
          GHC 9.8.4.
        </p>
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
    <div className="test-results" role="status" aria-live="polite">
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

      {result.cases.map((tc, idx) => (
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
  if (result.status === 'rate-limited' || result.status === 'network-error') {
    return (
      <div className="test-results" role="alert">
        <div className="test-summary test-summary--warn">
          <span>! {result.status === 'rate-limited' ? 'Rate-limited' : 'Unreachable'}</span>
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
