import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useParams } from 'react-router-dom';
import { HaskellEditor } from '../components/Editor';
import { GhciRepl } from '../components/Repl';
import { Inline, RichText } from '../components/RichText';
import { SuiteRunOutput } from '../components/RunOutput';
import { ExamTimer } from '../components/Timer';
import { ALL_EXAMS, getExamById } from '../content/load';
import type { ExamPaper } from '../content/schema';
import { runTestSuite, type SuiteRunResult } from '../lib/harness';
import type { GhcDiagnostic } from '../lib/runner';
import {
  getStoreSnapshot,
  saveExamProgress,
  setLastActivity,
  subscribeStore,
} from '../lib/store';

function moduleFileName(code: string): string {
  const m = /^module\s+([\w.]+)/m.exec(code);
  return `${(m?.[1] ?? 'Main').replace(/\./g, '/')}.hs`;
}

export function ExamsIndexPage() {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);

  return (
    <div className="reading-page reading-page--wide">
      <header className="page-intro">
        <p className="eyebrow">3-hour Lexis simulation</p>
        <h1 className="page-title">Timed Exam Papers</h1>
        <p className="lead">
          Original multi-part papers in the shape of the COMP40009 January final. Read every part
          before you start, keep each required signature compiling, and stub what you have not
          finished with <code>= undefined</code>.
        </p>
      </header>

      <ol className="paper-list">
        {ALL_EXAMS.map((paper) => {
          const prog = store.exams[paper.id];
          const passed = new Set(prog?.passedParts ?? []);
          const marksPassed = paper.parts
            .filter((p) => passed.has(p.id))
            .reduce((acc, p) => acc + p.marks, 0);
          return (
            <li key={paper.id} className="paper-row">
              <div className="paper-num" aria-hidden="true">
                {paper.number}
              </div>
              <div className="paper-body">
                <h2 className="paper-title">
                  <Link to={`/exams/${paper.id}`}>
                    <span className="sr-only">Paper {paper.number}: </span>
                    {paper.title}
                  </Link>
                </h2>
                <p className="paper-subtitle">{paper.subtitle}</p>
                <p className="paper-overview">
                  <Inline text={paper.overview} />
                </p>
                <ul className="paper-parts" aria-label={`Paper ${paper.number} parts`}>
                  {paper.parts.map((part) => (
                    <li key={part.id}>
                      <span className="paper-part-mark">
                        {passed.has(part.id) ? '✓' : '○'}
                        <span className="sr-only">{passed.has(part.id) ? ' passed' : ' not passed'}</span>
                      </span>
                      <span><Inline text={part.title} /></span>
                      <span className="paper-part-weight">{part.marks}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="paper-side">
                <div className="paper-stat">
                  <span className="paper-stat-num">{marksPassed}</span>
                  <span className="paper-stat-label">/ {paper.totalMarks} marks passed</span>
                </div>
                <div className="paper-stat-label">{paper.durationMinutes / 60} hours · {paper.parts.length} parts</div>
                <Link to={`/exams/${paper.id}`} className="btn btn-primary btn-sm">
                  {prog?.draftCode ? 'Resume paper' : 'Open workbench'}
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ExamWorkbenchPage() {
  const { paperId } = useParams<{ paperId: string }>();
  const paper = paperId ? getExamById(paperId) : undefined;

  if (!paper || paper.status !== 'ready') {
    return (
      <div className="reading-page">
        <div className="prose">
          <h1>No such exam paper</h1>
          <p className="lead">There are {ALL_EXAMS.length} papers; pick one from the list.</p>
          <Link to="/exams" className="btn btn-primary">
            Back to Timed Exams
          </Link>
        </div>
      </div>
    );
  }

  return <ReadyExamWorkbench key={paper.id} paper={paper} />;
}

function ReadyExamWorkbench({ paper }: { paper: ExamPaper }) {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const defaultSec = paper.durationMinutes * 60;
  const saved = store.exams[paper.id];

  const [code, setCode] = useState<string>(() =>
    saved?.draftCode ? saved.draftCode : paper.skeletonCode,
  );
  const [activePartIdx, setActivePartIdx] = useState<number>(0);
  const [diagnostics, setDiagnostics] = useState<GhcDiagnostic[]>([]);
  const [suiteResult, setSuiteResult] = useState<SuiteRunResult | null>(null);
  const [runningMessage, setRunningMessage] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<'tests' | 'ghci'>('tests');
  const [mobilePane, setMobilePane] = useState<'spec' | 'work'>('spec');
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [solutionRevealed, setSolutionRevealed] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const activePart = paper.parts[activePartIdx] ?? paper.parts[0]!;
  const passedSet = new Set(saved?.passedParts ?? []);
  const remainingSeconds = saved?.remainingSeconds ?? defaultSec;

  const earnedMarks = paper.parts
    .filter((p) => passedSet.has(p.id))
    .reduce((sum, p) => sum + p.marks, 0);

  useEffect(() => {
    setLastActivity({
      path: `/exams/${paper.id}`,
      label: `Paper ${paper.number}: ${paper.title}`,
      detail: `${passedSet.size}/${paper.parts.length} parts passed (${earnedMarks}/${paper.totalMarks} marks)`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper.id, passedSet.size, earnedMarks]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement) {
        if (
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) ||
          e.target.isContentEditable ||
          e.target.closest('.cm-editor')
        ) {
          return;
        }
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '[' && activePartIdx > 0) {
        e.preventDefault();
        setActivePartIdx((i) => i - 1);
      } else if (e.key === ']' && activePartIdx < paper.parts.length - 1) {
        e.preventDefault();
        setActivePartIdx((i) => i + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePartIdx, paper.parts.length]);

  const handleCodeChange = (next: string) => {
    setCode(next);
    saveExamProgress(paper.id, { draftCode: next, defaultDurationSeconds: defaultSec });
  };

  const handleTick = useCallback(
    (nextRemaining: number) => {
      saveExamProgress(paper.id, {
        remainingSeconds: nextRemaining,
        defaultDurationSeconds: defaultSec,
      });
    },
    [paper.id, defaultSec],
  );

  const runPartTests = useCallback(
    async (partIndex: number) => {
      if (runningMessage) return;
      const part = paper.parts[partIndex];
      if (!part) return;
      const controller = new AbortController();
      abortRef.current = controller;
      setBottomTab('tests');
      setMobilePane('work');
      setRunningMessage(`Running ${part.label} tests on GHC 9.8.4…`);

      try {
        const res = await runTestSuite({
          userSource: code,
          tests: part.tests,
          extraImports: part.extraImports,
          signal: controller.signal,
          onStatus: (s) => setRunningMessage(s),
        });
        setSuiteResult(res);
        setDiagnostics(res.diagnostics);
        if (res.runStatus === 'ok' && res.allPassed) {
          const updated = Array.from(new Set([...(saved?.passedParts ?? []), part.id]));
          saveExamProgress(paper.id, {
            draftCode: code,
            passedParts: updated,
            defaultDurationSeconds: defaultSec,
          });
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setRunningMessage(null);
      }
    },
    [code, defaultSec, paper.id, paper.parts, runningMessage, saved?.passedParts],
  );

  const runAllParts = useCallback(async () => {
    if (runningMessage) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBottomTab('tests');
    setMobilePane('work');
    setRunningMessage('Running full paper test suite on GHC 9.8.4…');

    const allTests = paper.parts.flatMap((p) =>
      p.tests.map((t) => ({
        ...t,
        name: `[${p.label}] ${t.name}`,
      })),
    );
    const allExtraImports = Array.from(
      new Set(paper.parts.flatMap((p) => p.extraImports ?? [])),
    );

    try {
      const res = await runTestSuite({
        userSource: code,
        tests: allTests,
        extraImports: allExtraImports,
        signal: controller.signal,
        onStatus: (s) => setRunningMessage(s),
      });
      setSuiteResult(res);
      setDiagnostics(res.diagnostics);

      if (res.runStatus === 'ok') {
        const newlyPassed: string[] = [];
        for (const p of paper.parts) {
          const prefix = `[${p.label}] `;
          const partCases = res.cases.filter((c) => c.name.startsWith(prefix));
          if (
            partCases.length === p.tests.length &&
            partCases.every((c) => c.status === 'pass')
          ) {
            newlyPassed.push(p.id);
          }
        }
        const merged = Array.from(new Set([...(saved?.passedParts ?? []), ...newlyPassed]));
        saveExamProgress(paper.id, {
          draftCode: code,
          passedParts: merged,
          defaultDurationSeconds: defaultSec,
        });
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setRunningMessage(null);
    }
  }, [code, defaultSec, paper.id, paper.parts, runningMessage, saved?.passedParts]);

  const handleResetSkeleton = () => {
    if (!window.confirm('Reset the exam editor back to the original skeleton?')) return;
    setCode(paper.skeletonCode);
    setDiagnostics([]);
    setSuiteResult(null);
    saveExamProgress(paper.id, {
      draftCode: paper.skeletonCode,
      defaultDurationSeconds: defaultSec,
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - var(--topbar))' }}>
      <div className="exam-bar" role="region" aria-label="Exam timer and controls">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 'var(--t-base)', margin: 0 }}>
            Paper {paper.number}: {paper.title}
          </h1>
          <span className={`badge ${earnedMarks === paper.totalMarks ? 'badge--good' : 'badge--accent'}`}>
            {earnedMarks} / {paper.totalMarks} marks passed
          </span>
        </div>

        <ExamTimer
          remainingSeconds={remainingSeconds}
          defaultDurationSeconds={defaultSec}
          onTick={handleTick}
        />

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {runningMessage ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => abortRef.current?.abort()}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void runAllParts()}
            >
              Run all parts
            </button>
          )}
        </div>
      </div>

      <div
        className="workbench workbench--spec-left"
        style={{ height: 'auto', flex: 1, minHeight: 0 }}
      >
        <div className="mobile-pane-tabs" role="tablist" aria-label="Exam panes">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={mobilePane === 'spec'}
            onClick={() => setMobilePane('spec')}
          >
            Specification
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={mobilePane === 'work'}
            onClick={() => setMobilePane('work')}
          >
            Editor &amp; Tests
          </button>
        </div>

        <section
          className={`pane pane--left ${mobilePane === 'spec' ? 'is-mobile-active' : ''}`}
          aria-label="Exam specification"
        >
          <div className="tabbar" role="tablist" aria-label="Exam parts">
            {paper.parts.map((p, idx) => {
              const passed = passedSet.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={idx === activePartIdx}
                  onClick={() => setActivePartIdx(idx)}
                >
                  {passed ? '✓ ' : ''}
                  {p.label}
                  <span className="tab-sub">{p.marks} marks</span>
                </button>
              );
            })}
          </div>

          <div className="pane-body prose">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              <span className="badge badge--haskell">
                {activePart.label} · {activePart.marks} marks
              </span>
              {passedSet.has(activePart.id) ? (
                <span className="badge badge--good">✓ Passed</span>
              ) : (
                <span className="badge">○ Not yet passed</span>
              )}
            </div>

            <h2 style={{ marginTop: '0.4rem' }}><Inline text={activePart.title} /></h2>
            <RichText text={activePart.spec} />

            <h3>Requirements</h3>
            <ul>
              {activePart.requirements.map((req, i) => (
                <li key={i}><Inline text={req} /></li>
              ))}
            </ul>

            <div style={{ margin: '1rem 0' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!!runningMessage}
                onClick={() => void runPartTests(activePartIdx)}
              >
                Run {activePart.label} tests ({activePart.tests.length})
              </button>
            </div>

            {activePart.hints.map((hint, idx) => (
              <details key={idx} className="disclosure">
                <summary>Progressive hint {idx + 1}</summary>
                <div className="disclosure-body"><Inline text={hint} /></div>
              </details>
            ))}

            <details className="disclosure">
              <summary>Exam rules &amp; compilation-safety reminder</summary>
              <div className="disclosure-body">
                <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                  {paper.rulesSummary.map((r, i) => (
                    <li key={i}><Inline text={r} /></li>
                  ))}
                </ul>
              </div>
            </details>

            <div className="callout" style={{ marginTop: '1.25rem' }}>
              <div className="callout-title">Reference solution &amp; technique notes</div>
              {!solutionRevealed ? (
                <div>
                  <p style={{ margin: '0 0 0.6rem 0' }}>
                    Hidden during timed attempts. Reveal only after finishing or when reviewing
                    exam technique.
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setSolutionRevealed(true)}
                  >
                    Reveal reference solution
                  </button>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    style={{ marginBottom: '0.5rem' }}
                    onClick={() => setSolutionRevealed(false)}
                  >
                    Hide solution
                  </button>
                  <pre tabIndex={0}>
                    <code>{paper.solutionCode.trimEnd()}</code>
                  </pre>
                  <h3>Technique notes</h3>
                  <ul>
                    {paper.techniqueNotes.map((note, i) => (
                      <li key={i}><Inline text={note} /></li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>

        <section
          className={`pane ${mobilePane === 'work' ? 'is-mobile-active' : ''}`}
          aria-label="Exam code editor and test runner"
        >
          <div className="pane-header">
            <div className="pane-title">
              <span>{moduleFileName(paper.skeletonCode)}</span>
              <span className="badge">Auto-saved</span>
            </div>
            <div className="pane-actions">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setBottomTab('ghci');
                  setReloadTrigger((n) => n + 1);
                }}
              >
                Load in GHCi (:r)
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={handleResetSkeleton}
              >
                Reset skeleton
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!!runningMessage}
                onClick={() => void runPartTests(activePartIdx)}
              >
                Run {activePart.label}
              </button>
            </div>
          </div>

          <div className="vsplit">
            <div className="vsplit-top">
              <HaskellEditor
                value={code}
                onChange={handleCodeChange}
                diagnostics={diagnostics}
                onRunShortcut={() => void runPartTests(activePartIdx)}
                ariaLabel={`Exam editor for ${paper.title}`}
              />
            </div>

            <div className="vsplit-bottom">
              <div className="tabbar" role="tablist" aria-label="Exam test results and GHCi">
                <button
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={bottomTab === 'tests'}
                  onClick={() => setBottomTab('tests')}
                >
                  Test Output
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={bottomTab === 'ghci'}
                  onClick={() => setBottomTab('ghci')}
                >
                  Embedded GHCi
                </button>
              </div>
              {bottomTab === 'tests' ? (
                <SuiteRunOutput result={suiteResult} runningMessage={runningMessage} />
              ) : (
                <GhciRepl
                  editorSource={code}
                  initialSessionSource={code}
                  onDiagnostics={setDiagnostics}
                  reloadTrigger={reloadTrigger}
                  compact
                />
              )}
            </div>
          </div>
        </section>

        <div className="mobile-run-bar">
          <button
            type="button"
            className="btn btn-sm"
            disabled={!!runningMessage}
            onClick={() => void runAllParts()}
          >
            Run all
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!!runningMessage}
            onClick={() => void runPartTests(activePartIdx)}
          >
            Run {activePart.label}
          </button>
        </div>
      </div>
    </div>
  );
}
