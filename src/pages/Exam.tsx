import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { HaskellEditor } from '../components/Editor';
import { RealPapersList } from '../components/RealPapersList';
import { RealSpec, UNOFFICIAL_TESTS } from '../components/RealSpec';
import { GhciReplTab } from '../components/Repl';
import { Inline, RichText } from '../components/RichText';
import { NoTestsYet, SuiteRunOutput } from '../components/RunOutput';
import { ExamTimer, formatClock } from '../components/Timer';
import { ALL_EXAMS, REAL_PAPERS, getExamById } from '../content/load';
import { realPaperStarter } from '../content/realStarters';
import {
  isRealPaper,
  paperName,
  type AnyPaper,
  type ExamPaper,
  type ExamPart,
} from '../content/schema';
import { passesPart, runPaperSuite, runTestSuite, type SuiteRunResult } from '../lib/harness';
import type { GhcDiagnostic } from '../lib/runner';
import { useSpecNavigation } from '../lib/specScroll';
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
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            const heading = document.getElementById('real-papers-title');
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView({ block: 'start' });
          }}
        >
          Skip to {REAL_PAPERS.length} real past papers ↓
        </button>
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

      <RealPapersList progress={store.exams} />
    </div>
  );
}

export function ExamWorkbenchPage() {
  const { paperId } = useParams<{ paperId: string }>();
  const paper = paperId ? getExamById(paperId) : undefined;

  if (!paper || (!isRealPaper(paper) && paper.status !== 'ready')) {
    return (
      <div className="reading-page">
        <div className="prose">
          <h1>No such exam paper</h1>
          <p className="lead">Pick one of the {ALL_EXAMS.length} practice papers or {REAL_PAPERS.length} real past papers
            from the list.</p>
          <Link to="/exams" className="btn btn-primary">
            Back to Timed Exams
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ReadyExamWorkbench
      key={paper.id}
      paper={paper}
      skeleton={isRealPaper(paper) ? realPaperStarter(paper.id) : paper.skeletonCode}
    />
  );
}

function ReadyExamWorkbench({ paper, skeleton }: { paper: AnyPaper; skeleton: string }) {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const defaultSec = paper.durationMinutes * 60;
  const saved = store.exams[paper.id];

  const [code, setCode] = useState<string>(() =>
    saved?.draftCode ? saved.draftCode : skeleton,
  );
  const [diagnostics, setDiagnostics] = useState<GhcDiagnostic[]>([]);
  const [suiteResult, setSuiteResult] = useState<SuiteRunResult | null>(null);
  const [runningMessage, setRunningMessage] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<'tests' | 'ghci'>('tests');
  const [mobilePane, setMobilePane] = useState<'spec' | 'work'>('spec');
  const [reloadTrigger, setReloadTrigger] = useState(0);
  /** What the last run asked for, if there were no tests to run for it. */
  const [untestedRun, setUntestedRun] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // The active part is the one in view in the spec (or last jumped to). Every
  // shared run control targets it and names it.
  // A real paper's spec is a PDF, whose scrolling can't be seen from here, so there
  // the active part is simply the one last chosen.
  const specNav = useSpecNavigation();
  const { navRef, bodyRef, pinPart, scrollToPart, readingOffset, reanchorPin } = specNav;
  const real = isRealPaper(paper);
  const [chosenPartIdx, setChosenPartIdx] = useState(0);
  const activePartIdx = real ? chosenPartIdx : specNav.activePartIdx;

  // Below 960px the page itself scrolls, so each pane keeps its own page offset.
  const paneScroll = useRef({ spec: 0, work: 0 });
  const showPane = useCallback(
    (next: 'spec' | 'work') => {
      if (next === mobilePane) return;
      // Leaving the spec mid-jump: remember where the jump was going.
      paneScroll.current[mobilePane] = mobilePane === 'spec' ? readingOffset() : window.scrollY;
      setMobilePane(next);
    },
    [mobilePane, readingOffset],
  );
  useLayoutEffect(() => {
    window.scrollTo({ top: paneScroll.current[mobilePane], behavior: 'instant' });
    if (mobilePane === 'spec') reanchorPin();
  }, [mobilePane, reanchorPin]);

  /** On a narrow screen, switch to the work pane at its end, where results appear. */
  const showResults = useCallback(() => {
    setBottomTab('tests');
    showPane('work');
    paneScroll.current.work = document.documentElement.scrollHeight;
  }, [showPane]);

  const jumpToPart = useCallback(
    (index: number) => {
      // The spec must be laid out before it can be measured and scrolled.
      flushSync(() => {
        showPane('spec');
        setChosenPartIdx(index);
      });
      if (!real) {
        scrollToPart(index);
        return;
      }
      const heading = document.getElementById(`spec-${paper.parts[index]?.id}`);
      heading?.focus({ preventScroll: true });
      heading?.closest('section')?.scrollIntoView({ block: 'start' });
    },
    [paper.parts, real, scrollToPart, showPane],
  );

  const activePart = paper.parts[activePartIdx] ?? paper.parts[0]!;
  const passedSet = new Set(saved?.passedParts ?? []);
  const remainingSeconds = saved?.remainingSeconds ?? defaultSec;

  const testedParts = paper.parts.filter((p) => p.tests.length > 0);
  const earnedMarks = Math.min(
    paper.totalMarks,
    paper.parts.filter((p) => passedSet.has(p.id)).reduce((sum, p) => sum + p.marks, 0),
  );

  useEffect(() => {
    setLastActivity({
      path: `/exams/${paper.id}`,
      label: paperName(paper),
      detail:
        testedParts.length === 0
          ? `${paper.totalMarks} marks, no tests yet`
          : `${passedSet.size}/${paper.parts.length} parts passed (${earnedMarks}/${paper.totalMarks} marks)`,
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
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === '[' && activePartIdx > 0) {
        e.preventDefault();
        jumpToPart(activePartIdx - 1);
      } else if (e.key === ']' && activePartIdx < paper.parts.length - 1) {
        e.preventDefault();
        jumpToPart(activePartIdx + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePartIdx, jumpToPart, paper.parts.length]);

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

  /** Nothing to run: say so, and leave no earlier result on screen to be misread. */
  const reportUntested = useCallback(
    (scope: string) => {
      setSuiteResult(null);
      setDiagnostics([]);
      setUntestedRun(scope);
      showResults();
    },
    [showResults],
  );

  const runPartTests = useCallback(
    async (partIndex: number) => {
      if (runningMessage) return;
      const part = paper.parts[partIndex];
      if (!part) return;
      if (part.tests.length === 0) {
        reportUntested(part.label);
        return;
      }
      setUntestedRun(null);
      const controller = new AbortController();
      abortRef.current = controller;
      showResults();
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
        if (res.runStatus === 'ok' && passesPart(part.tests, res.cases)) {
          const updated = Array.from(new Set([...(saved?.passedParts ?? []), part.id]));
          // As in runAllParts, `code` may be older than the saved draft by now.
          saveExamProgress(paper.id, {
            passedParts: updated,
            defaultDurationSeconds: defaultSec,
          });
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setRunningMessage(null);
      }
    },
    [
      code,
      defaultSec,
      paper.id,
      paper.parts,
      reportUntested,
      runningMessage,
      saved?.passedParts,
      showResults,
    ],
  );

  const runAllParts = useCallback(async () => {
    if (runningMessage) return;
    const tested = paper.parts.filter((p) => p.tests.length > 0);
    if (tested.length === 0) {
      reportUntested('this paper');
      return;
    }
    setUntestedRun(null);
    const controller = new AbortController();
    abortRef.current = controller;
    showResults();
    setRunningMessage('Running full paper test suite on GHC 9.8.4…');

    try {
      const { result, passedPartIds } = await runPaperSuite({
        userSource: code,
        parts: tested,
        signal: controller.signal,
        onStatus: (s) => setRunningMessage(s),
      });
      setSuiteResult(result);
      setDiagnostics(result.diagnostics);

      if (result.runStatus === 'ok') {
        // The draft is saved on every edit. Saving `code` here would undo edits
        // made while the run was in progress.
        saveExamProgress(paper.id, {
          passedParts: Array.from(new Set([...(saved?.passedParts ?? []), ...passedPartIds])),
          defaultDurationSeconds: defaultSec,
        });
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setRunningMessage(null);
    }
  }, [
    code,
    defaultSec,
    paper.id,
    paper.parts,
    reportUntested,
    runningMessage,
    saved?.passedParts,
    showResults,
  ]);

  const runFromSpec = (index: number) => {
    if (real) setChosenPartIdx(index);
    else pinPart(index);
    void runPartTests(index);
  };

  const handleResetSkeleton = () => {
    if (!window.confirm('Reset the exam editor back to the original skeleton?')) return;
    setCode(skeleton);
    setUntestedRun(null);
    setDiagnostics([]);
    setSuiteResult(null);
    saveExamProgress(paper.id, {
      draftCode: skeleton,
      defaultDurationSeconds: defaultSec,
    });
  };

  const showNoTests =
    !runningMessage && !suiteResult && (untestedRun !== null || activePart.tests.length === 0);

  return (
    <div className="exam-workbench">
      <div className="exam-bar" role="region" aria-label="Exam timer and controls">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 'var(--t-base)', margin: 0 }}>
            {paperName(paper)}
          </h1>
          {testedParts.length === 0 ? (
            <span className="badge">○ {paper.totalMarks} marks · tests not added yet</span>
          ) : (
            <span className={`badge ${earnedMarks === paper.totalMarks ? 'badge--good' : 'badge--accent'}`}>
              {earnedMarks} / {paper.totalMarks} marks {real ? '· unofficial tests' : 'passed'}
            </span>
          )}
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

      <div className="workbench workbench--spec-left">
        <div className="mobile-pane-tabs" role="tablist" aria-label="Exam panes">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={mobilePane === 'spec'}
            onClick={() => showPane('spec')}
          >
            Specification
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={mobilePane === 'work'}
            onClick={() => showPane('work')}
          >
            Editor &amp; Tests
          </button>
        </div>

        <section
          className={`pane pane--left ${mobilePane === 'spec' ? 'is-mobile-active' : ''}`}
          aria-label="Exam specification"
        >
          {isRealPaper(paper) ? (
            <RealSpec
              paper={paper}
              navRef={navRef}
              activePartIdx={activePartIdx}
              passed={passedSet}
              running={!!runningMessage}
              onSelectPart={jumpToPart}
              onRunPart={runFromSpec}
            />
          ) : (
            <PracticeSpec
              paper={paper}
              navRef={navRef}
              bodyRef={bodyRef}
              activePartIdx={activePartIdx}
              passed={passedSet}
              running={!!runningMessage}
              onSelectPart={jumpToPart}
              onRunPart={runFromSpec}
            />
          )}
        </section>

        <section
          className={`pane ${mobilePane === 'work' ? 'is-mobile-active' : ''}`}
          aria-label="Exam code editor and test runner"
        >
          <div className="pane-header">
            <div className="pane-title">
              <span>{moduleFileName(skeleton)}</span>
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
                title="Ctrl/Cmd+Enter in the editor"
                disabled={!!runningMessage}
                onClick={() => void runPartTests(activePartIdx)}
              >
                Run {activePart.label} tests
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
              {bottomTab !== 'tests' ? null : showNoTests ? (
                <NoTestsYet
                  scope={untestedRun ?? (testedParts.length === 0 ? 'this paper' : activePart.label)}
                  attempted={untestedRun !== null}
                />
              ) : (
                <SuiteRunOutput
                  result={suiteResult}
                  runningMessage={runningMessage}
                  hasParts
                  caveat={real ? UNOFFICIAL_TESTS : undefined}
                  untestedParts={paper.parts.filter((p) => p.tests.length === 0).map((p) => p.label)}
                />
              )}
              <GhciReplTab
                visible={bottomTab === 'ghci'}
                editorSource={code}
                initialSessionSource={code}
                onDiagnostics={setDiagnostics}
                reloadTrigger={reloadTrigger}
                compact
              />
            </div>
          </div>
        </section>

        <div className="mobile-run-bar">
          <span className="mobile-clock">
            <span className="sr-only">Time left: </span>
            {remainingSeconds > 0 ? formatClock(remainingSeconds) : 'Time’s up'}
          </span>
          {runningMessage ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => abortRef.current?.abort()}
            >
              Cancel
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-sm" onClick={() => void runAllParts()}>
                Run all
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void runPartTests(activePartIdx)}
              >
                Run {activePart.label} tests
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** The specification of one of our own papers, as one scrollable document. */
function PracticeSpec({
  paper,
  navRef,
  bodyRef,
  activePartIdx,
  passed,
  running,
  onSelectPart,
  onRunPart,
}: {
  paper: ExamPaper;
  navRef: RefObject<HTMLElement | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  activePartIdx: number;
  passed: ReadonlySet<string>;
  running: boolean;
  onSelectPart: (index: number) => void;
  onRunPart: (index: number) => void;
}) {
  const [solutionRevealed, setSolutionRevealed] = useState(false);
  return (
    <>
      <nav ref={navRef} className="tabbar spec-nav" aria-label="Exam parts">
        {paper.parts.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            className="tab-btn"
            aria-current={idx === activePartIdx ? 'location' : undefined}
            onClick={() => onSelectPart(idx)}
          >
            {passed.has(p.id) ? '✓ ' : ''}
            {p.label}
            <span className="tab-sub">{p.marks} marks</span>
          </button>
        ))}
      </nav>

      <div
        ref={bodyRef}
        className="pane-body prose spec-doc"
        role="region"
        aria-label="Exam specification text"
        tabIndex={0}
      >
        <header>
          <p className="eyebrow">
            Paper {paper.number} · {paper.durationMinutes / 60} hours · {paper.totalMarks} marks
          </p>
          <h2>{paper.title}</h2>
          <p><Inline text={paper.overview} /></p>
          <h3>Exam rules</h3>
          <ul>
            {paper.rulesSummary.map((rule, i) => (
              <li key={i}><Inline text={rule} /></li>
            ))}
          </ul>
        </header>

        {paper.parts.map((part, idx) => (
          <ExamPartSection
            key={part.id}
            part={part}
            passed={passed.has(part.id)}
            running={running}
            onRun={() => onRunPart(idx)}
          />
        ))}

        <section className="callout" aria-labelledby="spec-solution-title">
          <h2 id="spec-solution-title" className="callout-title">
            Reference solution &amp; technique notes
          </h2>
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
        </section>
      </div>
    </>
  );
}

function ExamPartSection({
  part,
  passed,
  running,
  onRun,
}: {
  part: ExamPart;
  passed: boolean;
  running: boolean;
  onRun: () => void;
}) {
  const headingId = `spec-${part.id}`;
  return (
    <section className="spec-part" data-spec-part aria-labelledby={headingId}>
      <div className="spec-part-meta">
        <span className="badge badge--haskell">
          {part.label} · {part.marks} marks
        </span>
        {passed ? (
          <span className="badge badge--good">✓ Passed</span>
        ) : (
          <span className="badge">○ Not yet passed</span>
        )}
      </div>

      <h2 id={headingId} tabIndex={-1}>
        <span className="sr-only">{part.label}: </span>
        <Inline text={part.title} />
      </h2>
      <RichText text={part.spec} />

      <h3>Requirements</h3>
      <ul>
        {part.requirements.map((req, i) => (
          <li key={i}><Inline text={req} /></li>
        ))}
      </ul>

      <div style={{ margin: '1rem 0' }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={running}
          onClick={onRun}
        >
          Run {part.label} tests ({part.tests.length})
        </button>
      </div>

      {part.hints.map((hint, idx) => (
        <details key={idx} className="disclosure">
          <summary>Progressive hint {idx + 1}</summary>
          <div className="disclosure-body"><Inline text={hint} /></div>
        </details>
      ))}
    </section>
  );
}
