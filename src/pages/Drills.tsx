import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { HaskellEditor } from '../components/Editor';
import { GhciReplTab } from '../components/Repl';
import { Inline, RichText } from '../components/RichText';
import { SuiteRunOutput } from '../components/RunOutput';
import { ALL_DRILLS, getDrillById, getDrillsByTopic } from '../content/load';
import {
  isWriteOrRefactorDrill,
  type Difficulty,
  type Drill,
  type DrillKind,
  type PredictOrMcDrill,
  type WriteOrRefactorDrill,
} from '../content/schema';
import { runTestSuite, type SuiteRunResult } from '../lib/harness';
import { getTopicMeta, TOPICS } from '../lib/nav';
import type { GhcDiagnostic } from '../lib/runner';
import {
  getStoreSnapshot,
  recordDrillOutcome,
  saveDrillDraft,
  setLastActivity,
  subscribeStore,
} from '../lib/store';

function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable ||
    Boolean(el.closest('.cm-editor'))
  );
}

export function DrillsIndexPage() {
  const { topic } = useParams<{ topic?: string }>();
  const navigate = useNavigate();
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);

  const [difficulty, setDifficulty] = useState<'all' | Difficulty>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'missed' | 'solved'>('all');
  const [kindFilter, setKindFilter] = useState<'all' | DrillKind>('all');

  const activeTopic = topic ? getTopicMeta(topic) : undefined;

  const baseList = useMemo(
    () => (topic ? getDrillsByTopic(topic) : ALL_DRILLS),
    [topic],
  );

  const filtered = useMemo(() => {
    return baseList.filter((d) => {
      if (difficulty !== 'all' && d.difficulty !== difficulty) return false;
      if (kindFilter !== 'all' && d.kind !== kindFilter) return false;
      const st = store.drills[d.id]?.status ?? 'unseen';
      if (statusFilter === 'unsolved' && st === 'solved') return false;
      if (statusFilter === 'missed' && st !== 'missed') return false;
      if (statusFilter === 'solved' && st !== 'solved') return false;
      return true;
    });
  }, [baseList, difficulty, kindFilter, statusFilter, store.drills]);

  const groups = useMemo(
    () =>
      TOPICS.map((t) => ({
        id: t.id,
        title: t.title,
        drills: filtered.filter((d) => d.topic === t.id),
      })).filter((g) => g.drills.length > 0),
    [filtered],
  );

  const handleRandomExamDrill = () => {
    const pool = filtered.length > 0 ? filtered : ALL_DRILLS;
    const unsolved = pool.filter((d) => store.drills[d.id]?.status !== 'solved');
    const source = unsolved.length > 0 ? unsolved : pool;
    const pick = source[Math.floor(Math.random() * source.length)];
    if (pick) {
      navigate(`/drills/${pick.topic}/${pick.id}`);
    }
  };

  return (
    <div className="reading-page reading-page--wide">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
        <div>
          <h1 className="page-title" style={{ marginBottom: '0.25rem' }}>
            {activeTopic ? activeTopic.title : 'All COMP40009 Drills'}
          </h1>
          <p className="card-desc">
            {activeTopic
              ? activeTopic.examSignal
              : 'Short, exam-authentic drills across all 8 examinable topics. Mixed write, refactor, predict, and multiple-choice.'}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleRandomExamDrill}
        >
          Random exam drill
        </button>
      </div>

      <div className="filter-bar" role="region" aria-label="Drill filters">
        <label htmlFor="filter-topic" className="sr-only">
          Topic
        </label>
        <select
          id="filter-topic"
          className="select"
          value={topic ?? ''}
          onChange={(e) =>
            navigate(e.target.value ? `/drills/${e.target.value}` : '/drills')
          }
        >
          <option value="">All 8 topics ({ALL_DRILLS.length})</option>
          {TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>

        <label htmlFor="filter-difficulty" className="sr-only">
          Difficulty
        </label>
        <select
          id="filter-difficulty"
          className="select"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as 'all' | Difficulty)}
        >
          <option value="all">All difficulties</option>
          <option value="core">Core</option>
          <option value="exam">Exam-level</option>
          <option value="stretch">Stretch</option>
        </select>

        <label htmlFor="filter-kind" className="sr-only">
          Drill type
        </label>
        <select
          id="filter-kind"
          className="select"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as 'all' | DrillKind)}
        >
          <option value="all">All types</option>
          <option value="write">Write (live GHCi)</option>
          <option value="refactor">Refactor (live GHCi)</option>
          <option value="predict">Predict output</option>
          <option value="mc">Multiple choice</option>
        </select>

        <label htmlFor="filter-status" className="sr-only">
          Status
        </label>
        <select
          id="filter-status"
          className="select"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | 'unsolved' | 'missed' | 'solved')
          }
        >
          <option value="all">All status</option>
          <option value="unsolved">Unsolved</option>
          <option value="missed">Missed</option>
          <option value="solved">Solved</option>
        </select>

        <span className="card-desc" style={{ marginLeft: 'auto' }}>
          Showing {filtered.length} of {baseList.length}
        </span>
      </div>

      {groups.map((group) => (
        <section key={group.id} className="drill-group" aria-labelledby={`group-${group.id}`}>
          {groups.length > 1 && (
            <h2 id={`group-${group.id}`} className="drill-group-title">
              <Link to={`/drills/${group.id}`}>{group.title}</Link>
              <span className="drill-group-count">
                {group.drills.length}
                <span className="sr-only"> drills</span>
              </span>
            </h2>
          )}
          <div className="drill-list">
            {group.drills.map((d) => {
              const st = store.drills[d.id]?.status ?? 'unseen';
              const topicMeta = getTopicMeta(d.topic);
              return (
                <Link
                  key={d.id}
                  to={`/drills/${d.topic}/${d.id}`}
                  className="drill-row"
                >
                  <div className="drill-row-main">
                    <span className="drill-row-title"><Inline text={d.title} /></span>
                    <span className="drill-row-sub">
                      {topicMeta?.shortTitle ?? d.topic} · <Inline text={d.examSignal} />
                    </span>
                  </div>
                  <div className="drill-row-badges">
                    <span className="badge badge--haskell">{d.kind}</span>
                    <span className="badge">{d.difficulty}</span>
                    <StatusBadge status={st} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      <div>
        {filtered.length === 0 && (
          <div className="callout">
            <div className="callout-title">No drills match these filters</div>
            <p style={{ margin: 0 }}>
              Clear one of the filters above or switch topics to see more drills.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: 'unseen' | 'attempted' | 'solved' | 'missed' }) {
  if (status === 'solved') {
    return <span className="badge badge--good">✓ Solved</span>;
  }
  if (status === 'missed') {
    return <span className="badge badge--bad">✕ Missed</span>;
  }
  if (status === 'attempted') {
    return <span className="badge badge--warn">• In progress</span>;
  }
  return <span className="badge">○ Unseen</span>;
}

export function DrillQuestionPage() {
  const { topic, drillId } = useParams<{ topic: string; drillId: string }>();
  const navigate = useNavigate();

  const drill = drillId ? getDrillById(drillId) : undefined;
  const siblings = useMemo(() => {
    const inTopic = topic ? getDrillsByTopic(topic) : ALL_DRILLS;
    return inTopic.length > 0 ? inTopic : ALL_DRILLS;
  }, [topic]);

  const idx = drill ? siblings.findIndex((d) => d.id === drill.id) : -1;
  const prevDrill = idx > 0 ? siblings[idx - 1] : undefined;
  const nextDrill = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : undefined;

  useEffect(() => {
    if (!drill) return;
    setLastActivity({
      path: `/drills/${drill.topic}/${drill.id}`,
      label: drill.title,
      detail: `${getTopicMeta(drill.topic)?.shortTitle ?? drill.topic} (${drill.kind})`,
    });
  }, [drill]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isEditable(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '[' && prevDrill) {
        e.preventDefault();
        navigate(`/drills/${prevDrill.topic}/${prevDrill.id}`);
      } else if (e.key === ']' && nextDrill) {
        e.preventDefault();
        navigate(`/drills/${nextDrill.topic}/${nextDrill.id}`);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prevDrill, nextDrill, navigate]);

  if (!drill) {
    return (
      <div className="reading-page">
        <div className="prose">
          <h1>Drill not found</h1>
          <Link to="/drills" className="btn btn-primary">
            Back to Drills
          </Link>
        </div>
      </div>
    );
  }

  if (isWriteOrRefactorDrill(drill)) {
    return (
      <WriteDrillWorkbench
        key={drill.id}
        drill={drill}
        prevDrill={prevDrill}
        nextDrill={nextDrill}
      />
    );
  }

  return (
    <ChoiceDrillView
      key={drill.id}
      drill={drill}
      prevDrill={prevDrill}
      nextDrill={nextDrill}
    />
  );
}

function WriteDrillWorkbench({
  drill,
  prevDrill,
  nextDrill,
}: {
  drill: WriteOrRefactorDrill;
  prevDrill?: Drill;
  nextDrill?: Drill;
}) {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const saved = store.drills[drill.id];
  const [code, setCode] = useState<string>(() => saved?.draftCode ?? drill.starterCode);
  const [diagnostics, setDiagnostics] = useState<GhcDiagnostic[]>([]);
  const [suiteResult, setSuiteResult] = useState<SuiteRunResult | null>(null);
  const [runningMessage, setRunningMessage] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<'tests' | 'ghci'>('tests');
  const [mobilePane, setMobilePane] = useState<'spec' | 'work'>('work');
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCodeChange = (next: string) => {
    setCode(next);
    saveDrillDraft(drill.id, next);
  };

  const handleRunTests = useCallback(async () => {
    if (runningMessage) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBottomTab('tests');
    setMobilePane('work');
    setRunningMessage('Running hidden test suite on GHC 9.8.4…');

    try {
      const res = await runTestSuite({
        userSource: code,
        tests: drill.tests,
        extraImports: drill.extraImports,
        signal: controller.signal,
        onStatus: (s) => setRunningMessage(s),
      });
      setSuiteResult(res);
      setDiagnostics(res.diagnostics);
      if (res.runStatus === 'ok') {
        recordDrillOutcome(
          drill.id,
          res.allPassed ? 'solved' : 'missed',
          code,
        );
      } else if (
        res.runStatus === 'compile-error' ||
        res.runStatus === 'runtime-error' ||
        res.runStatus === 'timeout'
      ) {
        recordDrillOutcome(drill.id, 'attempted', code);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setRunningMessage(null);
    }
  }, [code, drill, runningMessage]);

  const handleReset = () => {
    if (!window.confirm('Reset editor to starter code?')) return;
    setCode(drill.starterCode);
    setDiagnostics([]);
    setSuiteResult(null);
    saveDrillDraft(drill.id, drill.starterCode);
  };

  return (
    <div className="workbench workbench--spec-left" aria-label={`Drill: ${drill.title}`}>
      <div className="mobile-pane-tabs" role="tablist" aria-label="Drill panes">
        <button
          type="button"
          role="tab"
          className="tab-btn"
          aria-selected={mobilePane === 'spec'}
          onClick={() => setMobilePane('spec')}
        >
          Prompt &amp; Hints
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
        aria-label="Drill instructions"
      >
        <div className="pane-header">
          <div className="pane-title">
            <span className="badge badge--haskell">{drill.kind}</span>
            <span className="badge">{drill.difficulty}</span>
            <StatusBadge status={saved?.status ?? 'unseen'} />
          </div>
          <div className="pane-actions">
            {prevDrill && (
              <Link
                to={`/drills/${prevDrill.topic}/${prevDrill.id}`}
                className="btn btn-sm"
                title="Previous drill ([)"
              >
                ← Prev
              </Link>
            )}
            {nextDrill && (
              <Link
                to={`/drills/${nextDrill.topic}/${nextDrill.id}`}
                className="btn btn-sm"
                title="Next drill (])"
              >
                Next →
              </Link>
            )}
          </div>
        </div>

        <div className="pane-body prose">
          <h1 style={{ fontSize: 'var(--t-xl)', marginBottom: '0.35rem' }}><Inline text={drill.title} /></h1>
          <p className="card-desc" style={{ marginBottom: '1rem' }}>
            Exam signal: <Inline text={drill.examSignal} />
          </p>

          <RichText text={drill.prompt} className="drill-prompt" />

          {drill.hints.map((hint, idx) => (
            <details key={idx} className="disclosure">
              <summary>Hint {idx + 1}</summary>
              <div className="disclosure-body"><Inline text={hint} /></div>
            </details>
          ))}

          <details
            className="disclosure"
            open={showSolution}
            onToggle={(e) => setShowSolution((e.target as HTMLDetailsElement).open)}
          >
            <summary>Reference solution &amp; explanation</summary>
            <div className="disclosure-body">
              <pre tabIndex={0}>
                <code>{drill.solutionCode.trimEnd()}</code>
              </pre>
              <RichText text={drill.explanation} />
              {drill.techniqueNote && (
                <div className="callout callout--good">
                  <div className="callout-title">Exam technique</div>
                  <p style={{ margin: 0 }}><Inline text={drill.techniqueNote} /></p>
                </div>
              )}
            </div>
          </details>
        </div>
      </section>

      <section
        className={`pane ${mobilePane === 'work' ? 'is-mobile-active' : ''}`}
        aria-label="Editor and test runner"
      >
        <div className="pane-header">
          <div className="pane-title">
            <span>Solution Editor</span>
            <span className="badge">GHC 9.8.4</span>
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
            <button type="button" className="btn btn-sm btn-ghost" onClick={handleReset}>
              Reset
            </button>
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
                onClick={() => void handleRunTests()}
              >
                Run tests
              </button>
            )}
          </div>
        </div>

        <div className="vsplit">
          <div className="vsplit-top">
            <HaskellEditor
              value={code}
              onChange={handleCodeChange}
              diagnostics={diagnostics}
              onRunShortcut={() => void handleRunTests()}
              ariaLabel={`Code editor for ${drill.title}`}
            />
          </div>

          <div className="vsplit-bottom">
            <div className="tabbar" role="tablist" aria-label="Results and GHCi">
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={bottomTab === 'tests'}
                onClick={() => setBottomTab('tests')}
              >
                Tests ({drill.tests.length})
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
              <SuiteRunOutput
                result={suiteResult}
                runningMessage={runningMessage}
                passedAction={
                  <Link
                    to={
                      nextDrill
                        ? `/drills/${nextDrill.topic}/${nextDrill.id}`
                        : `/drills/${drill.topic}`
                    }
                    className="btn btn-sm passed-action"
                  >
                    {nextDrill ? 'Next drill →' : 'Last drill in this topic: back to the list'}
                  </Link>
                }
              />
            ) : null}
            <GhciReplTab
              visible={bottomTab === 'ghci'}
              editorSource={code}
              initialSessionSource={code}
              onDiagnostics={setDiagnostics}
              reloadTrigger={reloadTrigger}
              suggestedInput={drill.ghciSample}
              compact
            />
          </div>
        </div>
      </section>

      <div className="mobile-run-bar">
        <span className="card-desc">{drill.tests.length} tests</span>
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
            onClick={() => void handleRunTests()}
          >
            Run tests
          </button>
        )}
      </div>
    </div>
  );
}

function ChoiceDrillView({
  drill,
  prevDrill,
  nextDrill,
}: {
  drill: PredictOrMcDrill;
  prevDrill?: Drill;
  nextDrill?: Drill;
}) {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const saved = store.drills[drill.id];
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState<boolean>(false);

  const isCorrect = submitted && selected === drill.correctIndex;

  const handleSubmit = () => {
    if (selected === null) return;
    setSubmitted(true);
    recordDrillOutcome(
      drill.id,
      selected === drill.correctIndex ? 'solved' : 'missed',
    );
  };

  return (
    <div className="reading-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to={`/drills/${drill.topic}`} className="btn btn-sm btn-ghost">
            ← {getTopicMeta(drill.topic)?.shortTitle ?? drill.topic}
          </Link>
          <span className="badge badge--haskell">{drill.kind}</span>
          <span className="badge">{drill.difficulty}</span>
          <StatusBadge status={saved?.status ?? 'unseen'} />
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {prevDrill && (
            <Link to={`/drills/${prevDrill.topic}/${prevDrill.id}`} className="btn btn-sm">
              ← Prev
            </Link>
          )}
          {nextDrill && (
            <Link to={`/drills/${nextDrill.topic}/${nextDrill.id}`} className="btn btn-sm">
              Next →
            </Link>
          )}
        </div>
      </div>

      <article className="prose">
        <h1 style={{ fontSize: 'var(--t-xl)', marginBottom: '0.3rem' }}><Inline text={drill.title} /></h1>
        <p className="card-desc" style={{ marginBottom: '1.25rem' }}>
          Exam signal: <Inline text={drill.examSignal} />
        </p>

        <RichText text={drill.prompt} className="drill-prompt" />

        {drill.codeSnippet && (
          <pre tabIndex={0}>
            <code>{drill.codeSnippet.trimEnd()}</code>
          </pre>
        )}

        <div className="choice-list" role="radiogroup" aria-label="Answer choices">
          {drill.choices.map((choice, idx) => {
            let cls = 'choice-btn';
            if (submitted) {
              if (idx === drill.correctIndex) cls += ' is-correct';
              else if (idx === selected) cls += ' is-wrong';
            } else if (idx === selected) {
              cls += ' is-selected';
            }
            const letter = String.fromCharCode(65 + idx);
            return (
              <button
                key={idx}
                type="button"
                role="radio"
                aria-checked={selected === idx}
                className={cls}
                onClick={() => {
                  setSelected(idx);
                  if (submitted) setSubmitted(false);
                }}
              >
                <span className="choice-key">{letter}.</span>
                <span><Inline text={choice} /></span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1.25rem' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={selected === null}
            onClick={handleSubmit}
          >
            Check answer
          </button>
          {submitted && nextDrill && (
            <Link to={`/drills/${nextDrill.topic}/${nextDrill.id}`} className="btn">
              Next drill →
            </Link>
          )}
        </div>

        {submitted && (
          <div
            className={`callout ${isCorrect ? 'callout--good' : 'callout--bad'}`}
            role="status"
          >
            <div className="callout-title">
              {isCorrect ? '✓ Correct' : '✕ Not quite'}
            </div>
            <RichText text={drill.explanation} className="rich--tight" />
          </div>
        )}

        {drill.hints.map((hint, idx) => (
          <details key={idx} className="disclosure">
            <summary>Hint {idx + 1}</summary>
            <div className="disclosure-body"><Inline text={hint} /></div>
          </details>
        ))}
      </article>
    </div>
  );
}
