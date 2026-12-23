import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ALL_DRILLS, ALL_EXAMS, REAL_PAPERS } from '../content/load';
import { paperName } from '../content/schema';
import { TOPICS } from '../lib/nav';

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="shortcuts-title">Keyboard shortcuts</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Key</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>Enter</kbd>
              </td>
              <td>Run tests / Run main / Evaluate GHCi line</td>
            </tr>
            <tr>
              <td>
                <kbd>[</kbd> / <kbd>]</kbd>
              </td>
              <td>Previous / next drill or exam part</td>
            </tr>
            <tr>
              <td>
                <kbd>/</kbd>
              </td>
              <td>Quick jump to any route, topic, drill, or paper</td>
            </tr>
            <tr>
              <td>
                <kbd>?</kbd>
              </td>
              <td>Toggle this shortcuts reference</td>
            </tr>
            <tr>
              <td>
                <kbd>↑</kbd> / <kbd>↓</kbd>
              </td>
              <td>Walk GHCi command history</td>
            </tr>
            <tr>
              <td>
                <kbd>Esc</kbd>
              </td>
              <td>Close modal</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface JumpItem {
  label: string;
  meta: string;
  to: string;
}

export function JumpModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const items = useMemo<JumpItem[]>(() => {
    const base: JumpItem[] = [
      { label: 'Home & Exam Countdown', meta: 'Page', to: '/' },
      { label: 'GHCi Workbench (GHC 9.8.4)', meta: 'Workbench', to: '/ghci' },
      { label: 'Exam Technique & Lexis Survival', meta: 'Guide', to: '/technique' },
      { label: 'All Drills', meta: 'Drills', to: '/drills' },
      { label: 'Timed Exam Papers', meta: 'Exams', to: '/exams' },
    ];
    const topicItems: JumpItem[] = TOPICS.map((t) => ({
      label: t.title,
      meta: 'Topic',
      to: `/drills/${t.id}`,
    }));
    const drillItems: JumpItem[] = ALL_DRILLS.map((d) => ({
      label: d.title.replace(/`/g, ''),
      meta: `Drill · ${d.kind}`,
      to: `/drills/${d.topic}/${d.id}`,
    }));
    const examItems: JumpItem[] = ALL_EXAMS.filter((e) => e.status === 'ready').map((e) => ({
      label: `Paper ${e.number}: ${e.title}`,
      meta: 'Timed Exam',
      to: `/exams/${e.id}`,
    }));
    const realItems: JumpItem[] = REAL_PAPERS.map((p) => ({
      label: paperName(p),
      meta: 'Real past paper',
      to: `/exams/${p.id}`,
    }));
    return [...base, ...examItems, ...realItems, ...topicItems, ...drillItems];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) || it.meta.toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [items, query]);

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="jump-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="jump-title">Quick jump</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
        <label htmlFor="jump-search" className="sr-only">
          Filter routes, topics, and drills
        </label>
        <input
          id="jump-search"
          ref={inputRef}
          className="input"
          style={{ width: '100%', marginBottom: '0.75rem' }}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && filtered[0]) {
              go(filtered[0].to);
            }
          }}
          placeholder="Type a topic, drill title, GHCi, Paper 1…"
        />
        <div className="drill-list">
          {filtered.map((item) => (
            <button
              key={item.to}
              type="button"
              className="choice-btn"
              onClick={() => go(item.to)}
            >
              <span style={{ flex: 1 }}>{item.label}</span>
              <span className="badge">{item.meta}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="card-desc">No matches for “{query}”.</p>
          )}
        </div>
      </div>
    </div>
  );
}
