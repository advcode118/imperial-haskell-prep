import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ALL_DRILLS, ALL_EXAMS, REAL_PAPERS, getDrillById, getExamById } from '../content/load';
import { paperName } from '../content/schema';
import { getTopicMeta, TOPICS } from '../lib/nav';
import { getStoreSnapshot, subscribeStore } from '../lib/store';
import {
  applyThemePreference,
  cycleTheme,
  getEffectiveTheme,
  getThemePreference,
  type ThemePreference,
} from '../lib/theme';
import { JumpModal, ShortcutsModal } from './Modals';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.closest('.cm-editor')) return true;
  return false;
}

export function Layout() {
  const location = useLocation();
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const [themePref, setThemePref] = useState<ThemePreference>(() =>
    getThemePreference(),
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showJump, setShowJump] = useState(false);

  const isWorkbenchRoute =
    location.pathname.startsWith('/ghci') ||
    /^\/exams\/[^/]+$/.test(location.pathname) ||
    /^\/drills\/[^/]+\/[^/]+$/.test(location.pathname);

  useEffect(() => {
    setSidebarOpen(false);
    if (!isWorkbenchRoute) setFocusMode(false);
  }, [location.pathname, isWorkbenchRoute]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '?') {
        e.preventDefault();
        setShowJump(false);
        setShowShortcuts((v) => !v);
      } else if (e.key === '/') {
        e.preventDefault();
        setShowShortcuts(false);
        setShowJump((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleTheme = () => {
    const next = cycleTheme(themePref);
    setThemePref(next);
    applyThemePreference(next);
  };

  const effectiveTheme = getEffectiveTheme(themePref);
  const themeLabel =
    themePref === 'system'
      ? `Theme: Auto (${effectiveTheme})`
      : themePref === 'dark'
        ? 'Theme: Dark'
        : 'Theme: Light';

  const crumbs = buildBreadcrumbs(location.pathname);

  const solvedTotal = ALL_DRILLS.filter(
    (d) => store.drills[d.id]?.status === 'solved',
  ).length;

  return (
    <div
      className={`shell ${isWorkbenchRoute ? 'shell--workbench' : ''} ${
        focusMode ? 'shell--focus' : ''
      }`}
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="btn btn-sm mobile-menu-btn"
            aria-expanded={sidebarOpen}
            aria-controls="site-sidebar"
            onClick={() => setSidebarOpen((o) => !o)}
          >
            Menu
          </button>
          <Link to="/" className="brand-link">
            <span className="brand-mark" aria-hidden="true">
              λ
            </span>
            <span className="brand-text">COMP40009 Prep</span>
          </Link>

          <nav className="breadcrumb" aria-label="Breadcrumb">
            {crumbs.map((c, idx) => (
              <span
                key={`${c.label}-${idx}`}
                className="breadcrumb-item"
              >
                <span className="breadcrumb-sep" aria-hidden="true">
                  /
                </span>
                {c.to && idx < crumbs.length - 1 ? (
                  <Link to={c.to}>{c.label}</Link>
                ) : (
                  <span className="breadcrumb-current">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        </div>

        <div className="topbar-right">
          {isWorkbenchRoute && (
            <button
              type="button"
              className="btn btn-sm"
              aria-pressed={focusMode}
              onClick={() => setFocusMode((f) => !f)}
            >
              {focusMode ? 'Exit focus' : 'Focus'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setShowJump(true)}
            aria-label="Quick jump (press slash)"
          >
            Jump <kbd className="topbar-key">/</kbd>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setShowShortcuts(true)}
            aria-label="Keyboard shortcuts (press question mark)"
          >
            <kbd>?</kbd>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleToggleTheme}
            aria-label={`${themeLabel}. Click to switch theme`}
          >
            <span>
              <span className="topbar-optional">Theme: </span>
              {themePref === 'system' ? 'Auto' : themePref === 'dark' ? 'Dark' : 'Light'}
              {themePref === 'system' && (
                <span className="topbar-detail"> ({effectiveTheme})</span>
              )}
            </span>
          </button>
        </div>
      </header>

      <div
        className={`sidebar-overlay ${sidebarOpen ? 'is-open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside
        id="site-sidebar"
        className={`sidebar ${sidebarOpen ? 'is-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div>
          <p className="nav-section-title">Workbench</p>
          <ul className="nav-list">
            <li>
              <NavLink
                to="/"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              >
                <span>Home</span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/ghci"
                className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              >
                <span>GHCi REPL</span>
                <span className="nav-count">9.8.4</span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/drills"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              >
                <span>All Drills</span>
                <span className="nav-count">
                  {solvedTotal}/{ALL_DRILLS.length}
                </span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/exams"
                className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              >
                <span>Timed Exams</span>
                <span className="nav-count">{ALL_EXAMS.length + REAL_PAPERS.length}</span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/technique"
                className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              >
                <span>Exam Technique</span>
              </NavLink>
            </li>
          </ul>
        </div>

        <div>
          <p className="nav-section-title">Drill Topics</p>
          <ul className="nav-list">
            {TOPICS.map((t) => {
              const topicDrills = ALL_DRILLS.filter((d) => d.topic === t.id);
              const solved = topicDrills.filter(
                (d) => store.drills[d.id]?.status === 'solved',
              ).length;
              return (
                <li key={t.id}>
                  <NavLink
                    to={`/drills/${t.id}`}
                    className={({ isActive }) =>
                      `nav-link ${isActive ? 'is-active' : ''}`
                    }
                  >
                    <span>{t.shortTitle}</span>
                    <span className="nav-count">
                      {solved}/{topicDrills.length}
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="sidebar-foot">
          <strong>Unofficial study aid</strong>
          <span>Imperial COMP40009 · GHC 9.8.4</span>
          <span>Progress stored locally only.</span>
        </div>
      </aside>

      <main id="main-content" className="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      {showShortcuts && <ShortcutsModal onClose={() => setShowShortcuts(false)} />}
      {showJump && <JumpModal onClose={() => setShowJump(false)} />}
    </div>
  );
}

function buildBreadcrumbs(pathname: string): Array<{ label: string; to?: string }> {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) return [{ label: 'Overview' }];

  const first = parts[0];
  if (first === 'ghci') return [{ label: 'GHCi Workbench' }];
  if (first === 'technique') return [{ label: 'Exam Technique' }];
  if (first === 'exams') {
    if (parts[1]) {
      const exam = getExamById(parts[1]);
      return [
        { label: 'Exams', to: '/exams' },
        { label: exam ? paperName(exam) : parts[1] },
      ];
    }
    return [{ label: 'Timed Exams' }];
  }
  if (first === 'drills') {
    const out: Array<{ label: string; to?: string }> = [
      { label: 'Drills', to: '/drills' },
    ];
    if (parts[1]) {
      const topic = getTopicMeta(parts[1]);
      out.push({
        label: topic ? topic.shortTitle : parts[1],
        to: `/drills/${parts[1]}`,
      });
    }
    if (parts[2]) {
      const drill = getDrillById(parts[2]);
      out.push({ label: drill ? drill.title.replace(/`/g, '') : parts[2] });
    }
    return out;
  }
  return [{ label: 'Not found' }];
}
