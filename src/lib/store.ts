export interface DrillProgress {
  status: 'unseen' | 'attempted' | 'solved' | 'missed';
  attempts: number;
  lastUpdated: number;
  draftCode?: string;
}

export interface ExamProgress {
  draftCode: string;
  passedParts: string[];
  remainingSeconds: number;
  lastUpdated: number;
}

export interface LastActivity {
  path: string;
  label: string;
  detail: string;
  timestamp: number;
}

export interface StoreState {
  drills: Record<string, DrillProgress>;
  exams: Record<string, ExamProgress>;
  lastActivity?: LastActivity;
  ghciDraft?: string;
  ghciHistory: string[];
}

const STORE_KEY = 'ihp:state:v1';

const DEFAULT_STATE: StoreState = {
  drills: {},
  exams: {},
  ghciHistory: [],
};

type Listener = () => void;
const listeners = new Set<Listener>();

let cachedState: StoreState | null = null;

function readRaw(): StoreState {
  if (cachedState) return cachedState;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      cachedState = { ...DEFAULT_STATE, drills: {}, exams: {}, ghciHistory: [] };
      return cachedState;
    }
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    cachedState = {
      drills: parsed.drills && typeof parsed.drills === 'object' ? parsed.drills : {},
      exams: parsed.exams && typeof parsed.exams === 'object' ? parsed.exams : {},
      lastActivity: parsed.lastActivity,
      ghciDraft: typeof parsed.ghciDraft === 'string' ? parsed.ghciDraft : undefined,
      ghciHistory: Array.isArray(parsed.ghciHistory)
        ? parsed.ghciHistory.filter((x): x is string => typeof x === 'string').slice(-100)
        : [],
    };
    return cachedState;
  } catch {
    cachedState = { ...DEFAULT_STATE, drills: {}, exams: {}, ghciHistory: [] };
    return cachedState;
  }
}

function writeState(next: StoreState): void {
  cachedState = next;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    // quota or disabled storage
  }
  for (const fn of listeners) {
    fn();
  }
}

export function subscribeStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getStoreSnapshot(): StoreState {
  return readRaw();
}

export function recordDrillOutcome(
  drillId: string,
  status: 'attempted' | 'solved' | 'missed',
  draftCode?: string,
): void {
  const cur = readRaw();
  const prev = cur.drills[drillId];
  const nextStatus =
    prev?.status === 'solved' && status !== 'missed' ? 'solved' : status;
  writeState({
    ...cur,
    drills: {
      ...cur.drills,
      [drillId]: {
        status: nextStatus,
        attempts: (prev?.attempts ?? 0) + 1,
        lastUpdated: Date.now(),
        draftCode: draftCode ?? prev?.draftCode,
      },
    },
  });
}

export function saveDrillDraft(drillId: string, draftCode: string): void {
  const cur = readRaw();
  const prev = cur.drills[drillId];
  writeState({
    ...cur,
    drills: {
      ...cur.drills,
      [drillId]: {
        status: prev?.status ?? 'unseen',
        attempts: prev?.attempts ?? 0,
        lastUpdated: Date.now(),
        draftCode,
      },
    },
  });
}

export function saveExamProgress(
  paperId: string,
  patch: Partial<ExamProgress> & { defaultDurationSeconds?: number },
): void {
  const cur = readRaw();
  const prev = cur.exams[paperId];
  writeState({
    ...cur,
    exams: {
      ...cur.exams,
      [paperId]: {
        draftCode: patch.draftCode ?? prev?.draftCode ?? '',
        passedParts: patch.passedParts ?? prev?.passedParts ?? [],
        remainingSeconds:
          patch.remainingSeconds ??
          prev?.remainingSeconds ??
          patch.defaultDurationSeconds ??
          10800,
        lastUpdated: Date.now(),
      },
    },
  });
}

export function setLastActivity(activity: Omit<LastActivity, 'timestamp'>): void {
  const cur = readRaw();
  writeState({
    ...cur,
    lastActivity: {
      ...activity,
      timestamp: Date.now(),
    },
  });
}

export function saveGhciDraft(code: string): void {
  const cur = readRaw();
  writeState({ ...cur, ghciDraft: code });
}

export function pushGhciHistory(cmd: string): void {
  const trimmed = cmd.trim();
  if (!trimmed) return;
  const cur = readRaw();
  const deduped =
    cur.ghciHistory[cur.ghciHistory.length - 1] === trimmed
      ? cur.ghciHistory
      : [...cur.ghciHistory, trimmed].slice(-100);
  writeState({ ...cur, ghciHistory: deduped });
}

export function resetAllProgress(): void {
  writeState({ drills: {}, exams: {}, ghciHistory: [] });
}
