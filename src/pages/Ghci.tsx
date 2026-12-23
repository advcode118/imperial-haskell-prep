import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { HaskellEditor } from '../components/Editor';
import { GhciReplTab } from '../components/Repl';
import { MainRunOutput } from '../components/RunOutput';
import { assembleRunMainWithStdin, GHCI_PRESETS } from '../lib/haskell';
import {
  GHC_VERSION,
  runHaskell,
  type GhcDiagnostic,
  type RunResult,
} from '../lib/runner';
import {
  getStoreSnapshot,
  saveGhciDraft,
  setLastActivity,
  subscribeStore,
} from '../lib/store';

const DEFAULT_PRESET = GHCI_PRESETS[0]!;

export function GhciPage() {
  const store = useSyncExternalStore(subscribeStore, getStoreSnapshot);
  const [code, setCode] = useState<string>(() => store.ghciDraft ?? DEFAULT_PRESET.code);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEFAULT_PRESET.id);
  const [dirty, setDirty] = useState<boolean>(false);
  const [stdinText, setStdinText] = useState<string>('');
  const [diagnostics, setDiagnostics] = useState<GhcDiagnostic[]>([]);
  const [rightTab, setRightTab] = useState<'repl' | 'output'>('repl');
  const [mobilePane, setMobilePane] = useState<'editor' | 'repl'>('editor');
  const [reloadTrigger, setReloadTrigger] = useState<number>(0);
  const [suggestedCmd, setSuggestedCmd] = useState<string | undefined>(undefined);
  const [mainResult, setMainResult] = useState<RunResult | null>(null);
  const [runningMessage, setRunningMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setLastActivity({
      path: '/ghci',
      label: 'GHCi Workbench',
      detail: `GHC ${GHC_VERSION} interactive REPL`,
    });
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCodeChange = (next: string) => {
    setCode(next);
    setDirty(true);
    saveGhciDraft(next);
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = GHCI_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (dirty && code.trim() !== preset.code.trim()) {
      const ok = window.confirm(
        `Replace your current editor code with preset "${preset.label}"?`,
      );
      if (!ok) return;
    }
    setSelectedPresetId(preset.id);
    setCode(preset.code);
    setDirty(false);
    setDiagnostics([]);
    setSuggestedCmd(preset.suggestedCommand);
    saveGhciDraft(preset.code);
  };

  const handleLoadIntoRepl = () => {
    setRightTab('repl');
    setMobilePane('repl');
    setReloadTrigger((n) => n + 1);
  };

  const handleRunMain = useCallback(async () => {
    if (runningMessage) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setRightTab('output');
    setMobilePane('repl');
    setRunningMessage(`Compiling & running on GHC ${GHC_VERSION}…`);

    try {
      const assembled = assembleRunMainWithStdin(code, stdinText);
      const res = await runHaskell(assembled.code, {
        opt: 'O1',
        signal: controller.signal,
        lineOffset: assembled.lineOffset,
        maxUserLine: assembled.maxUserLine,
        onStatus: (msg) => setRunningMessage(msg),
      });
      setMainResult(res);
      setDiagnostics(res.diagnostics);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setRunningMessage(null);
    }
  }, [code, stdinText, runningMessage]);

  const handleCancelMain = () => {
    abortRef.current?.abort();
  };

  const handleClearEditor = () => {
    if (dirty && !window.confirm('Clear the module editor and diagnostics?')) {
      return;
    }
    const blank = 'module Scratch where\n\nmain :: IO ()\nmain = putStrLn "Ready"\n';
    setCode(blank);
    setDirty(false);
    setDiagnostics([]);
    setMainResult(null);
    saveGhciDraft(blank);
  };

  return (
    <div className="workbench" aria-label="GHCi Workbench">
      <div className="mobile-pane-tabs" role="tablist" aria-label="Workbench panes">
        <button
          type="button"
          role="tab"
          className="tab-btn"
          aria-selected={mobilePane === 'editor'}
          onClick={() => setMobilePane('editor')}
        >
          Module Editor
        </button>
        <button
          type="button"
          role="tab"
          className="tab-btn"
          aria-selected={mobilePane === 'repl'}
          onClick={() => setMobilePane('repl')}
        >
          GHCi &amp; Output
        </button>
      </div>

      <section
        className={`pane pane--left ${mobilePane === 'editor' ? 'is-mobile-active' : ''}`}
        aria-label="Haskell module editor pane"
      >
        <div className="pane-header">
          <div className="pane-title">
            <h1 style={{ fontSize: 'var(--t-base)', margin: 0 }}>Module Editor</h1>
            <span className="badge badge--haskell">GHC {GHC_VERSION}</span>
          </div>

          <div className="pane-actions">
            <label htmlFor="ghci-preset-select" className="sr-only">
              Load preset snippet
            </label>
            <select
              id="ghci-preset-select"
              className="select"
              value={selectedPresetId}
              aria-label="Load preset snippet"
              onChange={(e) => handleSelectPreset(e.target.value)}
            >
              {GHCI_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  Preset: {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleLoadIntoRepl}
            >
              Load (:r)
            </button>
            {runningMessage ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleCancelMain}
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void handleRunMain()}
              >
                Run main
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={handleClearEditor}
            >
              Reset
            </button>
          </div>
        </div>

        <div className="pane-body pane-body--flush">
          <HaskellEditor
            value={code}
            onChange={handleCodeChange}
            diagnostics={diagnostics}
            onRunShortcut={() => void handleRunMain()}
            ariaLabel="GHCi module editor"
          />
          <div className="stdin-bar">
            <label htmlFor="ghci-stdin">stdin (optional):</label>
            <input
              id="ghci-stdin"
              className="input input--mono"
              type="text"
              value={stdinText}
              onChange={(e) => setStdinText(e.target.value)}
              placeholder="Passed to getLine / getContents via temp-handle shim when non-empty"
            />
          </div>
        </div>
      </section>

      <section
        className={`pane ${mobilePane === 'repl' ? 'is-mobile-active' : ''}`}
        aria-label="Interactive GHCi and output pane"
      >
        <div className="tabbar" role="tablist" aria-label="REPL and run output">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={rightTab === 'repl'}
            onClick={() => setRightTab('repl')}
          >
            GHCi REPL
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={rightTab === 'output'}
            onClick={() => setRightTab('output')}
          >
            Run main output
          </button>
        </div>

        <div className="pane-body pane-body--flush">
          <GhciReplTab
            visible={rightTab === 'repl'}
            editorSource={code}
            initialSessionSource={code}
            onDiagnostics={setDiagnostics}
            reloadTrigger={reloadTrigger}
            suggestedInput={suggestedCmd}
          />
          {rightTab === 'output' && (
            <MainRunOutput result={mainResult} runningMessage={runningMessage} />
          )}
        </div>
      </section>

      <div className="mobile-run-bar">
        <button type="button" className="btn btn-sm" onClick={handleLoadIntoRepl}>
          Load (:r)
        </button>
        {runningMessage ? (
          <button type="button" className="btn btn-danger btn-sm" onClick={handleCancelMain}>
            Cancel
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void handleRunMain()}
          >
            Run main
          </button>
        )}
      </div>
    </div>
  );
}
