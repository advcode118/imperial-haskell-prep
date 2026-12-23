import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  createInitialGhciSession,
  executeGhciCommand,
  loadModuleIntoSession,
  type GhciSessionState,
} from '../lib/ghci';
import type { GhcDiagnostic } from '../lib/runner';
import { getStoreSnapshot, pushGhciHistory, subscribeStore } from '../lib/store';

export interface ReplEntry {
  id: number;
  command: string;
  output: string;
  kind: 'output' | 'error' | 'meta' | 'good';
}

export interface GhciReplProps {
  editorSource: string;
  initialSessionSource?: string;
  onDiagnostics?: (diags: GhcDiagnostic[]) => void;
  quickCommands?: string[];
  /** Increment this counter from parent to trigger a :reload from outside */
  reloadTrigger?: number;
  /** Increment/set command to run from parent */
  suggestedInput?: string;
  compact?: boolean;
  /** False while the REPL is kept mounted behind another tab */
  visible?: boolean;
}

const DEFAULT_QUICK_CMDS = [
  ':browse Data.Map',
  ':doc Data.Map.insertWith',
  ':t foldr',
  ':k Either',
  ':r',
  ':help',
];

/**
 * A REPL behind a tab: mounted when first shown, then kept, so its log and
 * bindings survive switching to another tab and back.
 */
export function GhciReplTab({ visible, ...props }: GhciReplProps & { visible: boolean }) {
  const [opened, setOpened] = useState(visible);
  if (visible && !opened) setOpened(true);
  if (!opened) return null;
  return (
    <div className="repl-tab" hidden={!visible}>
      <GhciRepl {...props} visible={visible} />
    </div>
  );
}

export function GhciRepl({
  editorSource,
  initialSessionSource = '',
  onDiagnostics,
  quickCommands = DEFAULT_QUICK_CMDS,
  reloadTrigger = 0,
  suggestedInput,
  compact = false,
  visible = true,
}: GhciReplProps) {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const [session, setSession] = useState<GhciSessionState>(() =>
    createInitialGhciSession(initialSessionSource),
  );
  const [entries, setEntries] = useState<ReplEntry[]>([
    {
      id: 1,
      command: ':help',
      output:
        'GHCi workbench (GHC 9.8.4 via play.haskell.org). Run :r to load the editor, or try offline :browse Data.Map / :doc foldr.',
      kind: 'meta',
    },
  ]);
  const [input, setInput] = useState('');
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const nextIdRef = useRef(2);
  const logRef = useRef<HTMLDivElement | null>(null);
  const prevReloadRef = useRef(0);

  useEffect(() => {
    if (suggestedInput) {
      setInput(suggestedInput);
    }
  }, [suggestedInput]);

  useEffect(() => {
    const log = logRef.current;
    if (visible && log) log.scrollTop = log.scrollHeight;
  }, [entries, busyStatus, visible]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const appendEntry = (
    command: string,
    output: string,
    kind: ReplEntry['kind'],
  ) => {
    const id = nextIdRef.current++;
    setEntries((prev) => [...prev, { id, command, output, kind }]);
  };

  const runCommand = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd || busyStatus) return;

    pushGhciHistory(cmd);
    setHistoryIdx(-1);
    setInput('');

    const controller = new AbortController();
    abortRef.current = controller;
    setBusyStatus('Working…');

    try {
      const res = await executeGhciCommand({
        rawInput: cmd,
        editorSource,
        session,
        signal: controller.signal,
        onStatus: (s) => setBusyStatus(s),
      });

      setSession(res.nextSession);
      if (res.diagnostics) {
        onDiagnostics?.(res.diagnostics);
      } else if (res.kind === 'good' || res.kind === 'output') {
        onDiagnostics?.([]);
      }

      if (res.clearLog) {
        setEntries([
          {
            id: nextIdRef.current++,
            command: cmd,
            output: res.output,
            kind: 'meta',
          },
        ]);
      } else {
        appendEntry(cmd, res.output, res.kind);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setBusyStatus(null);
    }
  };

  // Trigger external reload (e.g. clicking "Load (:r)" in parent toolbar)
  // The REPL may be mounted by that same click, so the first trigger counts too.
  useEffect(() => {
    if (reloadTrigger <= prevReloadRef.current) return;
    // Deferred so StrictMode's throwaway first mount does not start, then abort, a load.
    const id = window.setTimeout(() => {
      prevReloadRef.current = reloadTrigger;
      const controller = new AbortController();
      abortRef.current = controller;
      setBusyStatus('Loading module on GHC 9.8.4…');
      void loadModuleIntoSession(editorSource, session, controller.signal, (s) =>
        setBusyStatus(s),
      ).then((res) => {
        setSession(res.nextSession);
        onDiagnostics?.(res.diagnostics ?? []);
        appendEntry(':reload', res.output, res.kind);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setBusyStatus(null);
      });
    }, 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadTrigger]);

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
      e.preventDefault();
      void runCommand(input);
      return;
    }
    const hist = store.ghciHistory;
    if (e.key === 'ArrowUp' && hist.length > 0) {
      e.preventDefault();
      const nextIdx =
        historyIdx === -1 ? hist.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInput(hist[nextIdx] ?? '');
    } else if (e.key === 'ArrowDown' && hist.length > 0) {
      e.preventDefault();
      if (historyIdx === -1) return;
      if (historyIdx >= hist.length - 1) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInput(hist[nextIdx] ?? '');
      }
    }
  };

  const editorChanged = editorSource !== session.loadedModuleSource;

  return (
    <div className="repl" aria-label="Interactive GHCi REPL">
      <div ref={logRef} className="repl-log" role="log" aria-live="polite" aria-relevant="additions">
        {entries.map((entry) => (
          <div key={entry.id} className="repl-entry">
            <div className="repl-cmd">
              <span className="repl-prompt-glyph" aria-hidden="true">
                ghci&gt;
              </span>
              {entry.command}
            </div>
            <pre
              className={`repl-out ${
                entry.kind === 'error'
                  ? 'repl-out--err'
                  : entry.kind === 'meta'
                    ? 'repl-out--meta'
                    : entry.kind === 'good'
                      ? 'repl-out--good'
                      : ''
              }`}
            >
              {entry.output}
            </pre>
          </div>
        ))}
        {busyStatus && (
          <div className="repl-entry">
            <span className="repl-out--meta">… {busyStatus}</span>
          </div>
        )}
      </div>

      {editorChanged && !busyStatus && (
        <p className="repl-stale">
          Editor changed since GHCi last read it. Run <code>:r</code> to reload.
        </p>
      )}

      {!compact && (
        <div className="repl-quickbar" aria-label="Quick GHCi commands">
          <span>Quick:</span>
          {quickCommands.map((qc) => (
            <button
              key={qc}
              type="button"
              className="btn btn-sm btn-ghost"
              disabled={!!busyStatus}
              onClick={() => void runCommand(qc)}
            >
              {qc}
            </button>
          ))}
        </div>
      )}

      <form
        className="repl-input-row"
        onSubmit={(e) => {
          e.preventDefault();
          void runCommand(input);
        }}
      >
        <label htmlFor="ghci-repl-input" className="sr-only">
          GHCi expression or command
        </label>
        <span className="repl-prompt-glyph" aria-hidden="true">
          ghci&gt;
        </span>
        <input
          id="ghci-repl-input"
          className="repl-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Expression, let x = ..., :t, :k, :browse Data.Map, :doc, :i, :r"
          autoComplete="off"
          spellCheck={false}
        />
        {busyStatus ? (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={handleCancel}
          >
            Cancel
          </button>
        ) : (
          <button type="submit" className="btn btn-primary btn-sm">
            Eval
          </button>
        )}
      </form>
    </div>
  );
}
