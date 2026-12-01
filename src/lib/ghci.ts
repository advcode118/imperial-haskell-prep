import { assembleProgram } from './haskell';
import { formatBrowse, formatDoc, formatInfo } from './reference';
import { runHaskell, type GhcDiagnostic, type RunStatus } from './runner';

export interface GhciSessionState {
  loadedModuleSource: string;
  sessionDefs: string[];
  loaded: boolean;
}

export interface GhciCommandResult {
  output: string;
  kind: 'output' | 'error' | 'meta' | 'good';
  nextSession: GhciSessionState;
  diagnostics?: GhcDiagnostic[];
  clearLog?: boolean;
  runStatus?: RunStatus;
}

export function createInitialGhciSession(moduleSource = ''): GhciSessionState {
  return {
    loadedModuleSource: moduleSource,
    sessionDefs: [],
    loaded: false,
  };
}

const HELP_TEXT = [
  'Commands supported in this GHCi workbench:',
  '  <expr>              Evaluate expression (handles Show and IO actions)',
  '  let x = <expr>      Bind a value or helper in the current session',
  '  :t <expr>           Show inferred type (live GHC 9.8.4)',
  '  :k <Type>           Show kind of a type constructor (live GHC 9.8.4)',
  '  :browse [Module]    List signatures from curated closed-book stdlib (offline)',
  '  :doc <name>         Show docs + example (offline stdlib, live :t fallback)',
  '  :i / :info <name>   Show signature, fixity, instances (offline, :t fallback)',
  '  :l / :load / :r     Load or reload the module editor',
  '  :clear / :reset     Clear session bindings and REPL log',
  '  :help               Show this help',
].join('\n');

function extractWildcard(ghcout: string): string | null {
  // Matches GHC 9.8.4: Found type wildcard ‘_’ standing for ‘...’ (or ASCII quotes)
  // Also handles multi-line types indented beneath "standing for".
  const normalized = ghcout.replace(/\r\n/g, '\n');
  const singleLine = /standing for [‘']([^’'\n]+)[’']/.exec(normalized);
  if (singleLine?.[1]) {
    return singleLine[1].trim();
  }
  const multiLine = /standing for\s*\n\s*[‘']([\s\S]+?)[’']/.exec(normalized);
  if (multiLine?.[1]) {
    return multiLine[1].replace(/\s+/g, ' ').trim();
  }
  const general = /standing for [‘']([\s\S]+?)[’']/.exec(normalized);
  if (general?.[1]) {
    return general[1].replace(/\s+/g, ' ').trim();
  }
  return null;
}

function isIoTypeMismatch(ghcout: string): boolean {
  return (
    /No instance for \(Show \(IO /i.test(ghcout) ||
    /No instance for .*Show \(IO\b/i.test(ghcout) ||
    /actual type [‘']IO /i.test(ghcout) ||
    /Couldn't match type [‘']IO\b/i.test(ghcout)
  );
}

function isUnitIoMismatch(ghcout: string): boolean {
  return /No instance for \(Show \(\)\)/.test(ghcout);
}

function looksLikeSessionDef(input: string): string | null {
  const trimmed = input.trim();
  if (/^let\s+/.test(trimmed)) {
    return trimmed.replace(/^let\s+/, '');
  }
  // Top-level pattern/function binding like `foo x = x + 1` (but not `x == 1`, `x /= 1`, `x <= 1`, `x >= 1`)
  if (
    /^[a-z_][A-Za-z0-9_']*(\s+[A-Za-z0-9_'()[\],]+)*\s*=(?![=>])/.test(trimmed) &&
    !/\bin\b/.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

async function runTypeQuery(
  expr: string,
  session: GhciSessionState,
  signal?: AbortSignal,
  onStatus?: (s: string) => void,
): Promise<GhciCommandResult> {
  const assembled = assembleProgram({
    userSource: session.loadedModuleSource,
    extraPragmas: [
      '{-# LANGUAGE PartialTypeSignatures #-}',
      '{-# OPTIONS_GHC -Werror=partial-type-signatures #-}',
    ],
    sessionDefs: session.sessionDefs,
    stripUserMain: true,
    epilogue: [
      '_ihpHole :: _',
      `_ihpHole = ${expr}`,
      'main :: IO ()',
      'main = return ()',
    ].join('\n'),
  });

  const res = await runHaskell(assembled.code, {
    opt: 'O0',
    signal,
    lineOffset: assembled.lineOffset,
    maxUserLine: assembled.maxUserLine,
    onStatus,
  });

  if (res.status === 'cancelled' || res.status === 'network-error' || res.status === 'rate-limited') {
    return {
      output: res.errorMessage ?? 'Playground request failed.',
      kind: 'error',
      nextSession: session,
      runStatus: res.status,
    };
  }

  const inferred = extractWildcard(res.ghcout);
  if (inferred) {
    return {
      output: `${expr} :: ${inferred}`,
      kind: 'output',
      nextSession: session,
      runStatus: 'ok',
    };
  }

  return {
    output: res.ghcout.trim() || 'Could not determine type.',
    kind: 'error',
    nextSession: session,
    diagnostics: res.diagnostics,
    runStatus: res.status,
  };
}

async function runKindQuery(
  typeExpr: string,
  session: GhciSessionState,
  signal?: AbortSignal,
  onStatus?: (s: string) => void,
): Promise<GhciCommandResult> {
  const assembled = assembleProgram({
    userSource: session.loadedModuleSource,
    extraPragmas: [
      '{-# LANGUAGE PartialTypeSignatures, PolyKinds, KindSignatures #-}',
      '{-# OPTIONS_GHC -Werror=partial-type-signatures #-}',
    ],
    extraImports: ['import Data.Proxy (Proxy(Proxy))'],
    sessionDefs: session.sessionDefs,
    stripUserMain: true,
    epilogue: [
      `_ihpKindHole :: Proxy (${typeExpr} :: _)`,
      '_ihpKindHole = Proxy',
      'main :: IO ()',
      'main = return ()',
    ].join('\n'),
  });

  const res = await runHaskell(assembled.code, {
    opt: 'O0',
    signal,
    lineOffset: assembled.lineOffset,
    maxUserLine: assembled.maxUserLine,
    onStatus,
  });

  if (res.status === 'cancelled' || res.status === 'network-error' || res.status === 'rate-limited') {
    return {
      output: res.errorMessage ?? 'Playground request failed.',
      kind: 'error',
      nextSession: session,
      runStatus: res.status,
    };
  }

  const inferred = extractWildcard(res.ghcout);
  if (inferred) {
    return {
      output: `${typeExpr} :: ${inferred}`,
      kind: 'output',
      nextSession: session,
      runStatus: 'ok',
    };
  }

  return {
    output: res.ghcout.trim() || 'Could not determine kind.',
    kind: 'error',
    nextSession: session,
    diagnostics: res.diagnostics,
    runStatus: res.status,
  };
}

export async function loadModuleIntoSession(
  moduleSource: string,
  session: GhciSessionState,
  signal?: AbortSignal,
  onStatus?: (s: string) => void,
): Promise<GhciCommandResult> {
  const assembled = assembleProgram({
    userSource: moduleSource,
    stripUserMain: true,
    epilogue: 'main :: IO ()\nmain = return ()',
  });

  const res = await runHaskell(assembled.code, {
    opt: 'O0',
    signal,
    lineOffset: assembled.lineOffset,
    maxUserLine: assembled.maxUserLine,
    onStatus,
  });

  if (res.status === 'cancelled' || res.status === 'network-error' || res.status === 'rate-limited') {
    return {
      output: res.errorMessage ?? 'Could not reach playground.',
      kind: 'error',
      nextSession: session,
      runStatus: res.status,
    };
  }

  if (res.status === 'compile-error') {
    return {
      output: res.ghcout.trim() || 'Failed to load module.',
      kind: 'error',
      nextSession: session,
      diagnostics: res.diagnostics,
      runStatus: res.status,
    };
  }

  const warnings = res.ghcout.trim();
  const nextSession: GhciSessionState = {
    loadedModuleSource: moduleSource,
    sessionDefs: [],
    loaded: true,
  };

  return {
    output: warnings
      ? `Ok, module loaded (${res.timesecs.toFixed(2)}s).\n${warnings}`
      : `Ok, module loaded (${res.timesecs.toFixed(2)}s). Session bindings reset.`,
    kind: 'good',
    nextSession,
    diagnostics: res.diagnostics,
    runStatus: 'ok',
  };
}

export async function executeGhciCommand(opts: {
  rawInput: string;
  editorSource: string;
  session: GhciSessionState;
  signal?: AbortSignal;
  onStatus?: (s: string) => void;
}): Promise<GhciCommandResult> {
  const { rawInput, editorSource, session, signal, onStatus } = opts;
  const input = rawInput.trim();
  if (!input) {
    return { output: '', kind: 'meta', nextSession: session };
  }

  // :help / :?
  if (input === ':help' || input === ':?' || input === ':h') {
    return { output: HELP_TEXT, kind: 'meta', nextSession: session };
  }

  // :clear / :reset / :! clear
  if (input === ':clear' || input === ':reset' || input === ':! clear') {
    return {
      output: 'Session bindings cleared.',
      kind: 'meta',
      clearLog: true,
      nextSession: {
        ...session,
        sessionDefs: [],
      },
    };
  }

  // :load / :l / :reload / :r
  if (/^:(load|l|reload|r)(\s+.*)?$/.test(input)) {
    return loadModuleIntoSession(editorSource, session, signal, onStatus);
  }

  // :browse
  const browseMatch = /^:browse(?:\s+(.*))?$/.exec(input);
  if (browseMatch) {
    const arg = (browseMatch[1] ?? '').trim();
    const out = formatBrowse(arg);
    if (out) {
      return { output: out, kind: 'output', nextSession: session };
    }
    return {
      output: `Module '${arg}' is not in the offline closed-book catalogue.\nRun :browse (with no argument) to list available modules.`,
      kind: 'error',
      nextSession: session,
    };
  }

  // :doc
  const docMatch = /^:doc\s+(.+)$/.exec(input);
  if (docMatch?.[1]) {
    const query = docMatch[1].trim();
    const offline = formatDoc(query);
    if (offline) {
      return { output: offline, kind: 'output', nextSession: session };
    }
    onStatus?.(`'${query}' not in offline docs — checking type on GHC 9.8.4…`);
    const fallback = await runTypeQuery(query, session, signal, onStatus);
    if (fallback.kind === 'output') {
      return {
        ...fallback,
        output: `-- Not in offline stdlib catalogue; inferred from current scope:\n${fallback.output}`,
      };
    }
    return fallback;
  }

  // :info / :i
  const infoMatch = /^:(?:info|i)\s+(.+)$/.exec(input);
  if (infoMatch?.[1]) {
    const query = infoMatch[1].trim();
    const offline = formatInfo(query);
    if (offline) {
      return { output: offline, kind: 'output', nextSession: session };
    }
    onStatus?.(`'${query}' not in offline catalogue — checking type on GHC 9.8.4…`);
    const fallback = await runTypeQuery(query, session, signal, onStatus);
    if (fallback.kind === 'output') {
      return {
        ...fallback,
        output: `-- Not in offline stdlib catalogue; inferred from current scope:\n${fallback.output}`,
      };
    }
    return fallback;
  }

  // :t / :type
  const typeMatch = /^:(?:type|t)\s+(.+)$/.exec(input);
  if (typeMatch?.[1]) {
    return runTypeQuery(typeMatch[1].trim(), session, signal, onStatus);
  }

  // :k / :kind
  const kindMatch = /^:(?:kind|k)\s+(.+)$/.exec(input);
  if (kindMatch?.[1]) {
    return runKindQuery(kindMatch[1].trim(), session, signal, onStatus);
  }

  // Unknown colon command
  if (input.startsWith(':')) {
    return {
      output: `Unknown command '${input}'. Type :help for supported commands.`,
      kind: 'error',
      nextSession: session,
    };
  }

  // Session definition (let x = ... or f x = ...)
  const defBody = looksLikeSessionDef(input);
  if (defBody !== null) {
    const candidateDefs = [...session.sessionDefs, defBody];
    const assembled = assembleProgram({
      userSource: session.loadedModuleSource,
      sessionDefs: candidateDefs,
      stripUserMain: true,
      epilogue: 'main :: IO ()\nmain = return ()',
    });
    const res = await runHaskell(assembled.code, {
      opt: 'O0',
      signal,
      lineOffset: assembled.lineOffset,
      maxUserLine: assembled.maxUserLine,
      onStatus,
    });
    if (res.status === 'cancelled' || res.status === 'network-error' || res.status === 'rate-limited') {
      return {
        output: res.errorMessage ?? 'Playground request failed.',
        kind: 'error',
        nextSession: session,
        runStatus: res.status,
      };
    }
    if (res.status === 'compile-error') {
      return {
        output: res.ghcout.trim() || 'Definition did not compile.',
        kind: 'error',
        nextSession: session,
        diagnostics: res.diagnostics,
        runStatus: res.status,
      };
    }
    return {
      output: `Bound in session: ${defBody}`,
      kind: 'good',
      nextSession: {
        ...session,
        sessionDefs: candidateDefs,
      },
      runStatus: 'ok',
    };
  }

  // Expression evaluation: try `main = print (<expr>)` first
  const assembledShow = assembleProgram({
    userSource: session.loadedModuleSource,
    sessionDefs: session.sessionDefs,
    stripUserMain: true,
    epilogue: `main :: IO ()\nmain = print (${input})`,
  });

  const firstRes = await runHaskell(assembledShow.code, {
    opt: 'O1',
    signal,
    lineOffset: assembledShow.lineOffset,
    maxUserLine: assembledShow.maxUserLine,
    onStatus,
  });

  if (
    firstRes.status === 'cancelled' ||
    firstRes.status === 'network-error' ||
    firstRes.status === 'rate-limited'
  ) {
    return {
      output: firstRes.errorMessage ?? 'Playground request failed.',
      kind: 'error',
      nextSession: session,
      runStatus: firstRes.status,
    };
  }

  // Retry as IO action if GHC reports Show (IO ...) or IO type mismatch
  if (firstRes.status === 'compile-error' && isIoTypeMismatch(firstRes.ghcout)) {
    onStatus?.('Retrying expression as IO action…');
    const assembledIo = assembleProgram({
      userSource: session.loadedModuleSource,
      sessionDefs: session.sessionDefs,
      stripUserMain: true,
      epilogue: `main :: IO ()\nmain = (${input}) >>= \\_r -> return ()`,
    });
    // Actually try printing non-unit IO results first, or executing IO ()
    const assembledIoPrint = assembleProgram({
      userSource: session.loadedModuleSource,
      sessionDefs: session.sessionDefs,
      stripUserMain: true,
      epilogue: `main :: IO ()\nmain = (${input}) >>= print`,
    });

    const ioRes = await runHaskell(assembledIoPrint.code, {
      opt: 'O1',
      signal,
      lineOffset: assembledIoPrint.lineOffset,
      maxUserLine: assembledIoPrint.maxUserLine,
      onStatus,
    });

    if (ioRes.status === 'ok') {
      const out = ioRes.sout.trimEnd();
      return {
        output: out === '()' ? '(IO action completed)' : out || '(IO action completed)',
        kind: 'output',
        nextSession: session,
        runStatus: 'ok',
      };
    }

    if (ioRes.status === 'compile-error' && !isUnitIoMismatch(ioRes.ghcout)) {
      const bareRes = await runHaskell(assembledIo.code, {
        opt: 'O1',
        signal,
        lineOffset: assembledIo.lineOffset,
        maxUserLine: assembledIo.maxUserLine,
        onStatus,
      });
      if (bareRes.status === 'ok') {
        return {
          output: bareRes.sout.trimEnd() || '(IO action completed)',
          kind: 'output',
          nextSession: session,
          runStatus: 'ok',
        };
      }
      return {
        output: bareRes.ghcout.trim() || bareRes.serr.trim() || 'IO action failed.',
        kind: 'error',
        nextSession: session,
        diagnostics: bareRes.diagnostics,
        runStatus: bareRes.status,
      };
    }

    return {
      output: ioRes.serr.trim() || ioRes.ghcout.trim() || 'IO evaluation failed.',
      kind: 'error',
      nextSession: session,
      diagnostics: ioRes.diagnostics,
      runStatus: ioRes.status,
    };
  }

  if (firstRes.status === 'compile-error') {
    return {
      output: firstRes.ghcout.trim() || 'Compile error.',
      kind: 'error',
      nextSession: session,
      diagnostics: firstRes.diagnostics,
      runStatus: firstRes.status,
    };
  }

  if (firstRes.status === 'runtime-error') {
    const combined = [firstRes.sout.trimEnd(), firstRes.serr.trimEnd()]
      .filter(Boolean)
      .join('\n');
    return {
      output: combined || 'Runtime error.',
      kind: 'error',
      nextSession: session,
      runStatus: firstRes.status,
    };
  }

  return {
    output: firstRes.sout.trimEnd() || '(no output)',
    kind: 'output',
    nextSession: session,
    runStatus: 'ok',
  };
}
