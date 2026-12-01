import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { TECHNIQUE_GUIDE } from '../content/load';
import { setLastActivity } from '../lib/store';

export function TechniquePage() {
  useEffect(() => {
    setLastActivity({
      path: '/technique',
      label: 'Exam Technique',
      detail: 'Lexis survival & staff marking rules',
    });
  }, []);

  return (
    <article className="reading-page">
      <div className="prose">
        <span className="badge badge--warn" style={{ marginBottom: '0.75rem' }}>
          Staff Rules · Scientia &amp; Ed Discussion
        </span>
        <h1>{TECHNIQUE_GUIDE.title}</h1>
        <p className="lead">{TECHNIQUE_GUIDE.lead}</p>

        <table className="data-table">
          <tbody>
            {TECHNIQUE_GUIDE.examMeta.map((row) => (
              <tr key={row.label}>
                <th scope="row" style={{ width: '11rem' }}>
                  {row.label}
                </th>
                <td>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <nav
          aria-label="Technique sections"
          className="callout"
          style={{ marginTop: '1.25rem' }}
        >
          <div className="callout-title">On this page</div>
          <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
            {TECHNIQUE_GUIDE.sections.map((sec) => (
              <li key={sec.id} style={{ marginBottom: '0.2rem' }}>
                <a href={`#sec-${sec.id}`}>{sec.title}</a>
              </li>
            ))}
          </ul>
        </nav>

        {TECHNIQUE_GUIDE.sections.map((section) => (
          <section key={section.id} id={`sec-${section.id}`}>
            <h2>{section.title}</h2>
            <p>{section.intro}</p>

            {section.rules.map((rule) => (
              <div key={rule.id} style={{ marginBottom: '1.75rem' }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span
                    className={`badge ${
                      rule.tag === 'spec' ? 'badge--bad' : 'badge--haskell'
                    }`}
                  >
                    {rule.tag === 'spec' ? 'SPEC' : 'ADVICE'}
                  </span>
                  <span>{rule.title}</span>
                </h3>
                <p>{rule.summary}</p>

                {rule.bullets && rule.bullets.length > 0 && (
                  <ul>
                    {rule.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}

                {rule.code && (
                  <pre tabIndex={0}>
                    <code>{rule.code.trimEnd()}</code>
                  </pre>
                )}

                {rule.compare && (
                  <div className="compare-grid">
                    <div className="compare-box">
                      <div className="compare-head compare-head--bad">
                        ✕ {rule.compare.badLabel}
                      </div>
                      <pre tabIndex={0}>
                        <code>{rule.compare.badCode.trimEnd()}</code>
                      </pre>
                    </div>
                    <div className="compare-box">
                      <div className="compare-head compare-head--good">
                        ✓ {rule.compare.goodLabel}
                      </div>
                      <pre tabIndex={0}>
                        <code>{rule.compare.goodCode.trimEnd()}</code>
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </section>
        ))}

        <div className="callout callout--good" style={{ marginTop: '2rem' }}>
          <div className="callout-title">Put these rules under muscle memory</div>
          <p style={{ margin: '0 0 0.75rem 0' }}>
            Practise the <code>:browse</code> → <code>:doc</code> workflow in the GHCi workbench,
            or jump straight into the Efficiency &amp; Safety and GHCi Detective drills.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/ghci" className="btn btn-primary btn-sm">
              Open GHCi Workbench
            </Link>
            <Link to="/drills/efficiency-safety" className="btn btn-sm">
              Efficiency &amp; Safety Drills
            </Link>
            <Link to="/exams/paper-1" className="btn btn-sm">
              Start Paper 1
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
