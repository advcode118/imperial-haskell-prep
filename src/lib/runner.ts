export const PLAYGROUND_URL = 'https://play.haskell.org/submit';
export const GHC_VERSION = '9.8.4';
export const MIN_GAP_MS = 1500;

export type OptLevel = 'O0' | 'O1';

export interface PlaygroundPayload {
  code: string;
  version: string;
  opt: OptLevel;
  output: 'run';
}

export interface PlaygroundRawSuccess {
  ec: number;
  ghcout: string;
  sout: string;
  serr: string;
  timesecs: number;
}

export interface PlaygroundRawError {
  err: string;
}

export interface GhcDiagnostic {
  line: number;
  col: number;
  severity: 'error' | 'warning';
  message: string;
}

export type RunStatus =
  | 'ok'
  | 'compile-error'
  | 'runtime-error'
  | 'timeout'
  | 'rate-limited'
  | 'network-error'
  | 'cancelled';

export const TIMEOUT_MESSAGE =
  'play.haskell.org stopped this run after its time limit (about 5 seconds). ' +
  'Your code may loop or be too slow, or the server was busy.';

/** The playground gave no verdict on the program: nothing compiled or ran to completion. */
export function isRequestFailure(status: RunStatus): boolean {
  return (
    status === 'cancelled' ||
    status === 'timeout' ||
    status === 'network-error' ||
    status === 'rate-limited'
  );
}

export interface RunResult {
  status: RunStatus;
  ec: number;
  ghcout: string;
  sout: string;
  serr: string;
  timesecs: number;
  errorMessage?: string;
  diagnostics: GhcDiagnostic[];
}

export interface RunOptions {
  opt?: OptLevel;
  signal?: AbortSignal;
  lineOffset?: number;
  maxUserLine?: number;
  onStatus?: (message: string) => void;
}

let lastSubmitTimestamp = 0;
let queueTail: Promise<void> = Promise.resolve();

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function resetRateLimiterForTests(): void {
  lastSubmitTimestamp = 0;
  queueTail = Promise.resolve();
}

export function parseGhcDiagnostics(
  ghcout: string,
  lineOffset = 0,
  maxUserLine?: number,
): GhcDiagnostic[] {
  if (!ghcout.trim()) return [];
  const lines = ghcout.replace(/\r\n/g, '\n').split('\n');
  const diagnostics: GhcDiagnostic[] = [];
  const headerRe = /^(?:[^:\s]+\.hs):(\d+):(\d+)(?:-\d+)?:\s*(error|warning):\s*(.*)$/i;

  let current: GhcDiagnostic | null = null;

  for (const rawLine of lines) {
    const match = headerRe.exec(rawLine);
    if (match) {
      if (current) diagnostics.push(current);
      const rawNum = Number.parseInt(match[1] ?? '1', 10);
      const col = Number.parseInt(match[2] ?? '1', 10);
      const sev = (match[3]?.toLowerCase() === 'warning' ? 'warning' : 'error') as
        | 'error'
        | 'warning';
      const rest = (match[4] ?? '').trim();
      let mappedLine = rawNum - lineOffset;
      if (mappedLine < 1) mappedLine = 1;
      if (maxUserLine !== undefined && mappedLine > maxUserLine) {
        mappedLine = maxUserLine;
      }
      current = {
        line: mappedLine,
        col: Math.max(1, col),
        severity: sev,
        message: rest,
      };
    } else if (current) {
      if (rawLine.trim() === '' && current.message.length > 0) {
        // Keep blank line if followed by indented block, otherwise stop on next non-indented header
        current.message += '\n';
      } else if (/^\s+/.test(rawLine) || rawLine.startsWith('|') || rawLine.startsWith('•')) {
        current.message = current.message
          ? `${current.message}\n${rawLine.trimEnd()}`
          : rawLine.trim();
      } else {
        diagnostics.push(current);
        current = null;
      }
    }
  }

  if (current) diagnostics.push(current);

  return diagnostics.map((d) => ({
    ...d,
    message: d.message.trim() || `GHC ${d.severity}`,
  }));
}

export async function runHaskell(
  code: string,
  options: RunOptions = {},
): Promise<RunResult> {
  const { opt = 'O1', signal, lineOffset = 0, maxUserLine, onStatus } = options;

  let releaseSlot!: () => void;
  const previous = queueTail;
  queueTail = new Promise<void>((resolve) => {
    releaseSlot = resolve;
  });

  try {
    await previous;
    if (signal?.aborted) {
      return {
        status: 'cancelled',
        ec: -1,
        ghcout: '',
        sout: '',
        serr: '',
        timesecs: 0,
        errorMessage: 'Request cancelled.',
        diagnostics: [],
      };
    }

    const now = Date.now();
    const waitMs = Math.max(0, lastSubmitTimestamp + MIN_GAP_MS - now);
    if (waitMs > 0) {
      onStatus?.(`Rate-limit spacing (${(waitMs / 1000).toFixed(1)}s)…`);
      await sleepWithAbort(waitMs, signal);
    }

    lastSubmitTimestamp = Date.now();
    onStatus?.(`Running on GHC ${GHC_VERSION}…`);

    const payload: PlaygroundPayload = {
      code,
      version: GHC_VERSION,
      opt,
      output: 'run',
    };

    const response = await fetch(PLAYGROUND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (response.status === 429) {
      return {
        status: 'rate-limited',
        ec: 429,
        ghcout: '',
        sout: '',
        serr: '',
        timesecs: 0,
        errorMessage:
          'play.haskell.org rate-limited this request (HTTP 429). Wait a few seconds and retry.',
        diagnostics: [],
      };
    }

    if (!response.ok) {
      return {
        status: 'network-error',
        ec: response.status,
        ghcout: '',
        sout: '',
        serr: '',
        timesecs: 0,
        errorMessage: `play.haskell.org returned HTTP ${response.status}.`,
        diagnostics: [],
      };
    }

    const data = (await response.json()) as Partial<PlaygroundRawSuccess & PlaygroundRawError>;

    // HTTP 200 with {"err":"timeout"}: the 5 s limit covers compiling and running.
    if (typeof data.err === 'string' && /^timed?[\s-]?out$/i.test(data.err.trim())) {
      return {
        status: 'timeout',
        ec: 1,
        ghcout: '',
        sout: '',
        serr: '',
        timesecs: 0,
        errorMessage: TIMEOUT_MESSAGE,
        diagnostics: [],
      };
    }

    if (typeof data.err === 'string' && data.err.length > 0) {
      const isRate = /rate|limit|too many|busy/i.test(data.err);
      return {
        status: isRate ? 'rate-limited' : 'network-error',
        ec: 1,
        ghcout: '',
        sout: '',
        serr: '',
        timesecs: 0,
        errorMessage: data.err,
        diagnostics: [],
      };
    }

    const ec = typeof data.ec === 'number' ? data.ec : 0;
    const ghcout = typeof data.ghcout === 'string' ? data.ghcout : '';
    const sout = typeof data.sout === 'string' ? data.sout : '';
    const serr = typeof data.serr === 'string' ? data.serr : '';
    const timesecs = typeof data.timesecs === 'number' ? data.timesecs : 0;
    const diagnostics = parseGhcDiagnostics(ghcout, lineOffset, maxUserLine);

    const hasCompileError =
      diagnostics.some((d) => d.severity === 'error') ||
      (ec !== 0 && ghcout.trim().length > 0 && sout.trim().length === 0 && serr.trim().length === 0);

    let status: RunStatus = 'ok';
    if (hasCompileError) {
      status = 'compile-error';
    } else if (ec !== 0 || serr.trim().length > 0) {
      status = ec !== 0 ? 'runtime-error' : 'ok';
    }

    return {
      status,
      ec,
      ghcout,
      sout,
      serr,
      timesecs,
      diagnostics,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        status: 'cancelled',
        ec: -1,
        ghcout: '',
        sout: '',
        serr: '',
        timesecs: 0,
        errorMessage: 'Request cancelled.',
        diagnostics: [],
      };
    }
    const detail = err instanceof Error ? err.message : String(err);
    return {
      status: 'network-error',
      ec: -1,
      ghcout: '',
      sout: '',
      serr: '',
      timesecs: 0,
      errorMessage: `Could not reach play.haskell.org (${detail}). Offline :browse, :doc, and :info still work.`,
      diagnostics: [],
    };
  } finally {
    releaseSlot();
  }
}
