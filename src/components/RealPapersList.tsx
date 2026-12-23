import { Link } from 'react-router-dom';
import { REAL_PAPERS } from '../content/load';
import type { ExamProgress } from '../lib/store';
import { marksText, Stars } from './RealSpec';

const ARCHIVE_URL = 'https://wp.doc.ic.ac.uk/ajf/haskell-tests/';
const TESTED = REAL_PAPERS.filter((p) => p.parts.some((part) => part.tests.length > 0));
const RECOMMENDED = REAL_PAPERS.find((p) => p.recommended);

export function RealPapersList({ progress }: { progress: Record<string, ExamProgress> }) {
  return (
    <section className="real-papers" aria-labelledby="real-papers-title">
      <h2 id="real-papers-title" className="page-title" tabIndex={-1}>
        Real past papers
      </h2>
      <p className="lead">
        The {REAL_PAPERS.length} January Haskell tests set by{' '}
        <a href={ARCHIVE_URL} target="_blank" rel="noreferrer">
          Tony Field at Imperial College London ↗<span className="sr-only"> (new tab)</span>
        </a>
        . The specifications open from Imperial’s own server, next to the author’s starter code.
      </p>
      <div className="callout">
        <ul>
          <li>
            <strong>Start here:</strong> staff notes say Jamie Willis recommends{' '}
            {RECOMMENDED && (
              <Link to={`/exams/${RECOMMENDED.id}`}>
                {RECOMMENDED.title} ({RECOMMENDED.year})
              </Link>
            )}
            .
          </li>
          <li>
            <strong>What they miss:</strong> staff notes also say none of these papers used <code>Data.Map</code> or{' '}
            <code>Data.Set</code>, which appear in recent finals. Use the practice papers and drills
            for those.
          </li>
          <li>
            <strong>Unofficial tests:</strong> {TESTED.length} of the {REAL_PAPERS.length} papers have
            tests so far. We wrote them for this site from the specifications; they are not the
            author’s marking tests. The author does not publish solutions.
          </li>
          <li>
            The archive ends at 2025. The 2025/26 final (Sudoku) is not included. Difficulty stars
            are the author’s own ratings.
          </li>
        </ul>
      </div>

      <ol className="paper-list">
        {REAL_PAPERS.map((paper) => (
          <li key={paper.id} className="paper-row paper-row--real">
            <div className="paper-num" aria-hidden="true">
              {paper.year}
            </div>
            <div className="paper-body">
              <h3 className="paper-title">
                <Link to={`/exams/${paper.id}`}>
                  <span className="sr-only">{paper.year}: </span>
                  {paper.title}
                </Link>
              </h3>
              <p className="paper-subtitle">
                <Stars stars={paper.stars} />{' '}
                {paper.recommended && (
                  <span className="badge badge--accent">Recommended by staff</span>
                )}{' '}
                <span className="badge">
                  {TESTED.includes(paper) ? '● Unofficial tests' : '○ No tests yet'}
                </span>
              </p>
              <p className="paper-overview">{paper.overview}</p>
              <ul className="real-paper-parts" aria-label={`${paper.year} parts and marks`}>
                {paper.parts.map((part) => (
                  <li key={part.id}>
                    {part.label}: {marksText(part.marks, part.bonusMarks)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="paper-side">
              <div className="paper-stat-label">
                {paper.totalMarks} marks · {paper.durationMinutes / 60} hours
              </div>
              <Link to={`/exams/${paper.id}`} className="btn btn-sm">
                {progress[paper.id]?.draftCode ? 'Resume' : 'Open'}
                <span className="sr-only"> {paper.title}</span>
              </Link>
              <a className="paper-stat-label" href={paper.pageUrl} target="_blank" rel="noreferrer">
                Author’s page ↗<span className="sr-only"> for {paper.title} (new tab)</span>
              </a>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
