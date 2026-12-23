import { useState, useSyncExternalStore, type RefObject } from 'react';
import type { RealPaper } from '../content/schema';
import { Inline } from './RichText';

/** Small or touch-first screens: phones show no inline PDF, and iPads only its first page. */
const NO_INLINE_PDF = '(max-width: 700px), (hover: none) and (pointer: coarse)';

function subscribeMedia(onChange: () => void): () => void {
  const query = window.matchMedia(NO_INLINE_PDF);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function canShowPdfInline(): boolean {
  // Older browsers leave pdfViewerEnabled undefined; only an explicit "no" counts.
  return navigator.pdfViewerEnabled !== false && !window.matchMedia(NO_INLINE_PDF).matches;
}

export function Stars({ stars }: { stars: number }) {
  return (
    <span className="stars" title={`Author's difficulty rating: ${stars} of 3`}>
      <span aria-hidden="true">
        Difficulty <span className="stars-marks">{'★'.repeat(stars) + '☆'.repeat(3 - stars)}</span>
      </span>
      <span className="sr-only">
        Difficulty {stars} of 3 (author’s rating)
      </span>
    </span>
  );
}

/** Said wherever the results of our tests for a real paper can be seen. */
export const UNOFFICIAL_TESTS =
  'These are unofficial tests, written for this site from the specification. They are not the author’s marking tests, so passing them does not guarantee the marks.';

export function marksText(marks: number, bonus: number): string {
  if (bonus === 0) return marks === 0 ? 'no marks' : `${marks} mark${marks === 1 ? '' : 's'}`;
  return marks === 0 ? `${bonus} bonus` : `${marks} marks + ${bonus} bonus`;
}

/**
 * The specification pane of a real paper: the PDF on Imperial's server, embedded
 * with the browser's own viewer, plus the parts and marks in our own words.
 */
export function RealSpec({
  paper,
  navRef,
  activePartIdx,
  passed,
  running,
  onSelectPart,
  onRunPart,
}: {
  paper: RealPaper;
  navRef: RefObject<HTMLElement | null>;
  activePartIdx: number;
  passed: ReadonlySet<string>;
  running: boolean;
  onSelectPart: (index: number) => void;
  onRunPart: (index: number) => void;
}) {
  const inline = useSyncExternalStore(subscribeMedia, canShowPdfInline);
  const [open, setOpen] = useState(false);
  const showParts = open || !inline;

  return (
    <>
      <nav ref={navRef} className="tabbar spec-nav" aria-label="Exam parts">
        {paper.parts.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            className="tab-btn"
            aria-current={idx === activePartIdx ? 'location' : undefined}
            onClick={() => {
              setOpen(true);
              onSelectPart(idx);
            }}
          >
            {passed.has(p.id) ? '✓ ' : ''}
            {p.label}
            <span className="tab-sub">{marksText(p.marks, p.bonusMarks)}</span>
          </button>
        ))}
      </nav>

      <div className="real-spec-bar">
        {inline && (
          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={open}
            aria-controls="real-spec-parts"
            onClick={() => setOpen(!open)}
          >
            {open ? '▾' : '▸'} Parts and marks
          </button>
        )}
        <a
          className={`btn btn-sm ${inline ? '' : 'btn-primary'}`}
          href={paper.pdfUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open PDF ↗<span className="sr-only"> (new tab)</span>
        </a>
        <a className="real-spec-credit" href={paper.pageUrl} target="_blank" rel="noreferrer">
          Tony Field, Imperial ↗<span className="sr-only"> (author’s page, new tab)</span>
        </a>
      </div>

      {showParts && (
        <div
          id="real-spec-parts"
          className={`prose spec-doc real-spec-parts ${inline ? 'real-spec-parts--above' : ''}`}
          role="region"
          aria-label="Parts and marks"
          tabIndex={0}
        >
          {!inline && (
            <p className="callout">
              This device can’t show the whole PDF inside the page. Use <strong>Open PDF</strong> to
              read the specification in a new tab, then come back here for the editor.
            </p>
          )}
          <p className="eyebrow">
            {paper.year} January test · {paper.durationMinutes / 60} hours · {paper.totalMarks} marks ·{' '}
            <Stars stars={paper.stars} />
          </p>
          <p>{paper.overview}</p>
          {paper.note && <p>{paper.note}</p>}
          {paper.parts.some((p) => p.tests.length > 0) && <p className="callout">{UNOFFICIAL_TESTS}</p>}
          {paper.resources.length > 0 && (
            <ul>
              {paper.resources.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.label} ↗<span className="sr-only"> (new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          {paper.parts.map((part, idx) => (
            <section key={part.id} className="spec-part" aria-labelledby={`spec-${part.id}`}>
              <div className="spec-part-meta">
                <span className="badge badge--haskell">
                  {part.label} · {marksText(part.marks, part.bonusMarks)}
                </span>
                {part.tests.length === 0 ? (
                  <span className="badge">○ Tests not added yet</span>
                ) : passed.has(part.id) ? (
                  <span className="badge badge--good">✓ Passed unofficial tests</span>
                ) : (
                  <span className="badge">○ Unofficial tests not yet passed</span>
                )}
              </div>
              <h2 id={`spec-${part.id}`} tabIndex={-1}>
                <span className="sr-only">{part.label}: </span>
                {part.title}
              </h2>
              <p>{part.summary}</p>
              <ul>
                {part.questions.map((q) => (
                  <li key={q.name}>
                    <Inline text={q.name} />: {marksText(q.marks, q.bonusMarks)}
                  </li>
                ))}
              </ul>
              {part.testNote && (
                <p>
                  <strong>About the tests:</strong> <Inline text={part.testNote} />
                </p>
              )}
              {part.tests.some((t) => t.bonus) && (
                <p>Tests named “Bonus” are optional. The part counts as passed without them.</p>
              )}
              {part.tests.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={running}
                  onClick={() => onRunPart(idx)}
                >
                  Run {part.label} tests ({part.tests.length}, unofficial)
                </button>
              )}
            </section>
          ))}

          <p className="callout">
            The author does not publish solutions, so there is no reference solution to reveal here.
          </p>
        </div>
      )}

      {inline && (
        <iframe
          className="real-spec-pdf"
          src={`${paper.pdfUrl}#view=FitH`}
          title={`Specification PDF: ${paper.title} (${paper.year}), from Imperial College London`}
        />
      )}
    </>
  );
}
