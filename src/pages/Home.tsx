import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ALL_DRILLS, ALL_EXAMS, REAL_PAPERS } from '../content/load';
import { EXAM_TARGET_ISO } from '../lib/nav';
import { getStoreSnapshot, subscribeStore } from '../lib/store';

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  passed: boolean;
}

function computeCountdown(nowMs: number): CountdownParts {
  const targetMs = Date.parse(EXAM_TARGET_ISO);
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  if (diffSec <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, passed: true };
  }
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds, passed: false };
}

export function HomePage() {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    computeCountdown(Date.now()),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(computeCountdown(Date.now()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const solvedDrills = ALL_DRILLS.filter(
    (d) => store.drills[d.id]?.status === 'solved',
  ).length;
  const readyExams = ALL_EXAMS.filter((e) => e.status === 'ready');
  const partsPassed = readyExams.reduce(
    (acc, e) => acc + (store.exams[e.id]?.passedParts.length ?? 0),
    0,
  );
  const partsTotal = readyExams.reduce((acc, e) => acc + e.parts.length, 0);

  return (
    <div className="reading-page reading-page--wide">
      <header className="page-intro">
        <p className="eyebrow">Imperial COMP40009 · Unofficial revision workbench</p>
        <h1 className="page-title page-title--display">Haskell Final Test Prep</h1>
        <p className="lead">
          Targeted drills, timed 3-hour papers, closed-book GHCi practice, and staff exam
          technique for students who already know Haskell.
        </p>
      </header>

      <section className="countdown-box" aria-label="Exam countdown">
        <div>
          <div className="countdown-label">COMP40009 Haskell Final Test</div>
          <div className="countdown-date">
            Wednesday 6 January 2027 · 13:00 GMT (Europe/London)
          </div>
          <div className="card-desc">
            3 hours · Lexis lab mode · Closed-book · GHCi available · No Hoogle
          </div>
        </div>
        <div className="countdown-digits" aria-live="off">
          {countdown.passed ? (
            <span className="badge badge--good">Exam time reached</span>
          ) : (
            <>
              <div className="countdown-unit">
                <span className="countdown-num">{countdown.days}</span>
                <span className="countdown-unit-label">days</span>
              </div>
              <div className="countdown-unit">
                <span className="countdown-num">
                  {String(countdown.hours).padStart(2, '0')}
                </span>
                <span className="countdown-unit-label">hrs</span>
              </div>
              <div className="countdown-unit">
                <span className="countdown-num">
                  {String(countdown.minutes).padStart(2, '0')}
                </span>
                <span className="countdown-unit-label">min</span>
              </div>
              <div className="countdown-unit">
                <span className="countdown-num">
                  {String(countdown.seconds).padStart(2, '0')}
                </span>
                <span className="countdown-unit-label">sec</span>
              </div>
            </>
          )}
        </div>
      </section>

      {store.lastActivity && (
        <section className="resume-banner" aria-label="Continue where you left off">
          <div>
            <strong>Continue where you left off:</strong> {store.lastActivity.label}{' '}
            <span style={{ color: 'var(--muted)' }}>— {store.lastActivity.detail}</span>
          </div>
          <Link to={store.lastActivity.path} className="btn btn-primary btn-sm">
            Resume
          </Link>
        </section>
      )}

      <section aria-label="Study sections">
        <div className="card-grid card-grid--2">
          <Link to="/ghci" className="card">
            <div className="card-header">
              <h2 className="card-title">GHCi Workbench</h2>
              <span className="badge badge--haskell">GHC 9.8.4</span>
            </div>
            <p className="card-desc">
              Two-pane Haskell editor and interactive REPL. Practise closed-book{' '}
              <code>:browse</code>, <code>:doc</code>, <code>:i</code>, <code>:t</code>, and{' '}
              <code>:k</code> against five exam-shaped presets.
            </p>
            <div className="card-meta">
              <span>Offline stdlib + live playground</span>
              <span>Open →</span>
            </div>
          </Link>

          <Link to="/drills" className="card">
            <div className="card-header">
              <h2 className="card-title">Topic Drills</h2>
              <span className="badge badge--accent">
                {solvedDrills} / {ALL_DRILLS.length} solved
              </span>
            </div>
            <p className="card-desc">
              Short, sharp write, refactor, predict, and multiple-choice drills across all 8
              examinable topics — including <code>Data.Map</code>/<code>Data.Set</code> and
              Monads.
            </p>
            <div className="card-meta">
              <span>{ALL_DRILLS.length} drills · 8 topics</span>
              <span>Practise →</span>
            </div>
          </Link>

          <Link to="/exams" className="card">
            <div className="card-header">
              <h2 className="card-title">Timed Exam Papers</h2>
              <span className="badge badge--good">
                {partsPassed} / {partsTotal} parts
              </span>
            </div>
            <p className="card-desc">
              3-hour Lexis-style workbench with countdown, multi-part specs,{' '}
              <code>= undefined</code> skeletons, QuickCheck + unit harnesses, hints, and idiomatic
              solutions.
            </p>
            <div className="card-meta">
              <span>
                {readyExams.length} practice papers · {REAL_PAPERS.length} real past papers
              </span>
              <span>Start paper →</span>
            </div>
          </Link>

          <Link to="/technique" className="card">
            <div className="card-header">
              <h2 className="card-title">Exam Technique</h2>
              <span className="badge badge--warn">Must read</span>
            </div>
            <p className="card-desc">
              Every staff rule from Scientia and Ed: compilation safety (<code>= undefined</code> +
              block comments), efficiency mark traps, the 10-line rule, and Lexis survival.
            </p>
            <div className="card-meta">
              <span>Staff rules · Lexis survival</span>
              <span>Read guide →</span>
            </div>
          </Link>
        </div>
      </section>

      <section className="prose home-notes">
        <h2>How this exam works</h2>
        <ul>
          <li>
            <strong>Format:</strong> 3-hour Lexis/LabTS programming test (same structure as the
            2-hour interim, longer scope). Spec is released only when the timer starts.
          </li>
          <li>
            <strong>Closed-book, GHCi yes, Hoogle no:</strong> Use <code>:browse</code>,{' '}
            <code>:doc</code>, <code>:info</code>, and <code>:t</code> in GHCi /{' '}
            <code>cabal repl</code> as your documentation.
          </li>
          <li>
            <strong>Submission trap:</strong> Your test file is overwritten by the original on
            submission. Never delete required top-level signatures; stub unfinished parts with{' '}
            <code>= undefined</code> and wrap attempts in <code>{'{- ... -}'}</code>.
          </li>
          <li>
            <strong>High-yield syllabus warnings:</strong> Trees always appear;{' '}
            <code>Data.Map</code> and <code>Data.Set</code> are explicitly on the new-style final
            (absent from old Tony Field papers); Functors, Applicatives, and Monads were omitted
            from the interim and may appear in January.
          </li>
        </ul>
      </section>
    </div>
  );
}
