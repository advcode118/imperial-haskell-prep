import type { HarnessTestSpec } from '../lib/harness';

export type DrillKind = 'write' | 'refactor' | 'predict' | 'mc';
export type Difficulty = 'core' | 'exam' | 'stretch';

export interface BaseDrill {
  id: string;
  topic: string;
  title: string;
  difficulty: Difficulty;
  examSignal: string;
  prompt: string;
  hints: string[];
  explanation: string;
  techniqueNote?: string;
}

export interface WriteOrRefactorDrill extends BaseDrill {
  kind: 'write' | 'refactor';
  starterCode: string;
  solutionCode: string;
  extraImports?: string[];
  tests: HarnessTestSpec[];
  ghciSample?: string;
}

export interface PredictOrMcDrill extends BaseDrill {
  kind: 'predict' | 'mc';
  codeSnippet?: string;
  choices: string[];
  correctIndex: number;
}

export type Drill = WriteOrRefactorDrill | PredictOrMcDrill;

export function isWriteOrRefactorDrill(d: Drill): d is WriteOrRefactorDrill {
  return d.kind === 'write' || d.kind === 'refactor';
}

export interface ExamPart {
  id: string;
  label: string;
  title: string;
  marks: number;
  spec: string;
  requirements: string[];
  hints: string[];
  tests: HarnessTestSpec[];
  extraImports?: string[];
}

export interface ExamPaper {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  status: 'ready' | 'coming-soon';
  durationMinutes: number;
  totalMarks: number;
  topics: string[];
  overview: string;
  rulesSummary: string[];
  skeletonCode: string;
  solutionCode: string;
  techniqueNotes: string[];
  parts: ExamPart[];
}

/** One question of a real paper: the functions asked for, and what they are worth. */
export interface RealPaperQuestion {
  name: string;
  marks: number;
  bonusMarks: number;
}

export interface RealPaperPart {
  id: string;
  label: string;
  title: string;
  marks: number;
  bonusMarks: number;
  summary: string;
  questions: RealPaperQuestion[];
  /** Unofficial tests. Empty means none have been added yet, never "passes". */
  tests: HarnessTestSpec[];
  /** What the tests leave out and why, e.g. a bonus question. Shown with the part. */
  testNote?: string;
  extraImports?: string[];
}

/**
 * A real past paper by Tony Field. The specification stays on Imperial's server
 * (`pdfUrl`) and the author publishes no solutions, so neither has a field here.
 */
export interface RealPaper {
  id: string;
  year: number;
  title: string;
  /** The author's difficulty rating, 1 to 3. */
  stars: number;
  recommended: boolean;
  durationMinutes: number;
  totalMarks: number;
  /** Sum of the part marks, where that is more than the maximum mark. */
  cappedFrom?: number;
  pageUrl: string;
  pdfUrl: string;
  overview: string;
  note?: string;
  resources: Array<{ label: string; url: string }>;
  parts: RealPaperPart[];
}

export type AnyPaper = ExamPaper | RealPaper;

export function isRealPaper(p: AnyPaper): p is RealPaper {
  return 'pdfUrl' in p;
}

export function paperName(p: AnyPaper): string {
  return isRealPaper(p) ? `${p.year} past paper: ${p.title}` : `Paper ${p.number}: ${p.title}`;
}

export interface TechniqueCompare {
  badLabel: string;
  badCode: string;
  goodLabel: string;
  goodCode: string;
}

export interface TechniqueRule {
  id: string;
  tag: 'spec' | 'advice';
  title: string;
  summary: string;
  bullets?: string[];
  code?: string;
  compare?: TechniqueCompare;
}

export interface TechniqueSection {
  id: string;
  title: string;
  intro: string;
  rules: TechniqueRule[];
}

export interface TechniqueGuide {
  title: string;
  lead: string;
  examMeta: Array<{ label: string; value: string }>;
  sections: TechniqueSection[];
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function assertString(v: unknown, field: string): string {
  if (typeof v !== 'string' || v.length === 0) {
    throw new Error(`Expected non-empty string for ${field}`);
  }
  return v;
}

function assertStringArray(v: unknown, field: string): string[] {
  if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) {
    throw new Error(`Expected string[] for ${field}`);
  }
  return v;
}

function validateTests(raw: unknown, ctx: string): HarnessTestSpec[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error(`Expected non-empty tests array in ${ctx}`);
  }
  return raw.map((item, idx) => {
    if (!isObject(item)) throw new Error(`Invalid test #${idx} in ${ctx}`);
    const kind = item.kind === 'quickcheck' ? 'quickcheck' : 'eq';
    return {
      name: assertString(item.name, `${ctx}.tests[${idx}].name`),
      kind,
      expr: assertString(item.expr, `${ctx}.tests[${idx}].expr`),
      expected:
        kind === 'eq'
          ? assertString(item.expected, `${ctx}.tests[${idx}].expected`)
          : undefined,
      ...(item.bonus === true ? { bonus: true } : {}),
    };
  });
}

export function validateDrill(raw: unknown, ctx: string): Drill {
  if (!isObject(raw)) throw new Error(`Drill must be an object (${ctx})`);
  const id = assertString(raw.id, `${ctx}.id`);
  const topic = assertString(raw.topic, `${ctx}.topic`);
  const title = assertString(raw.title, `${ctx}.title`);
  const kind = assertString(raw.kind, `${ctx}.kind`) as DrillKind;
  if (!['write', 'refactor', 'predict', 'mc'].includes(kind)) {
    throw new Error(`Invalid drill kind '${kind}' in ${id}`);
  }
  const difficulty = assertString(raw.difficulty, `${ctx}.difficulty`) as Difficulty;
  if (!['core', 'exam', 'stretch'].includes(difficulty)) {
    throw new Error(`Invalid difficulty '${difficulty}' in ${id}`);
  }
  const examSignal = assertString(raw.examSignal, `${ctx}.examSignal`);
  const prompt = assertString(raw.prompt, `${ctx}.prompt`);
  const hints = assertStringArray(raw.hints ?? [], `${ctx}.hints`);
  const explanation = assertString(raw.explanation, `${ctx}.explanation`);
  const techniqueNote =
    typeof raw.techniqueNote === 'string' ? raw.techniqueNote : undefined;

  if (kind === 'write' || kind === 'refactor') {
    return {
      id,
      topic,
      title,
      kind,
      difficulty,
      examSignal,
      prompt,
      hints,
      explanation,
      techniqueNote,
      starterCode: assertString(raw.starterCode, `${id}.starterCode`),
      solutionCode: assertString(raw.solutionCode, `${id}.solutionCode`),
      extraImports: raw.extraImports
        ? assertStringArray(raw.extraImports, `${id}.extraImports`)
        : undefined,
      tests: validateTests(raw.tests, id),
      ghciSample: typeof raw.ghciSample === 'string' ? raw.ghciSample : undefined,
    };
  }

  const choices = assertStringArray(raw.choices, `${id}.choices`);
  if (choices.length < 2) {
    throw new Error(`Expected >=2 choices in ${id}`);
  }
  if (
    typeof raw.correctIndex !== 'number' ||
    raw.correctIndex < 0 ||
    raw.correctIndex >= choices.length
  ) {
    throw new Error(`Invalid correctIndex in ${id}`);
  }

  return {
    id,
    topic,
    title,
    kind,
    difficulty,
    examSignal,
    prompt,
    hints,
    explanation,
    techniqueNote,
    codeSnippet: typeof raw.codeSnippet === 'string' ? raw.codeSnippet : undefined,
    choices,
    correctIndex: raw.correctIndex,
  };
}

export function validateExamPaper(raw: unknown, ctx: string): ExamPaper {
  if (!isObject(raw)) throw new Error(`Exam paper must be an object (${ctx})`);
  const id = assertString(raw.id, `${ctx}.id`);
  const status = raw.status === 'coming-soon' ? 'coming-soon' : 'ready';
  const number = typeof raw.number === 'number' ? raw.number : 1;
  const durationMinutes =
    typeof raw.durationMinutes === 'number' ? raw.durationMinutes : 180;
  const totalMarks = typeof raw.totalMarks === 'number' ? raw.totalMarks : 100;

  const rawParts = Array.isArray(raw.parts) ? raw.parts : [];
  const parts: ExamPart[] = rawParts.map((p, idx) => {
    if (!isObject(p)) throw new Error(`Invalid part #${idx} in ${id}`);
    return {
      id: assertString(p.id, `${id}.parts[${idx}].id`),
      label: assertString(p.label, `${id}.parts[${idx}].label`),
      title: assertString(p.title, `${id}.parts[${idx}].title`),
      marks: typeof p.marks === 'number' ? p.marks : 0,
      spec: assertString(p.spec, `${id}.parts[${idx}].spec`),
      requirements: assertStringArray(p.requirements ?? [], `${id}.parts[${idx}].requirements`),
      hints: assertStringArray(p.hints ?? [], `${id}.parts[${idx}].hints`),
      tests: validateTests(p.tests, `${id}.parts[${idx}]`),
      extraImports: p.extraImports
        ? assertStringArray(p.extraImports, `${id}.parts[${idx}].extraImports`)
        : undefined,
    };
  });

  if (status === 'ready' && parts.length === 0) {
    throw new Error(`Ready exam ${id} must contain at least one part`);
  }

  return {
    id,
    number,
    title: assertString(raw.title, `${id}.title`),
    subtitle: assertString(raw.subtitle, `${id}.subtitle`),
    status,
    durationMinutes,
    totalMarks,
    topics: assertStringArray(raw.topics ?? [], `${id}.topics`),
    overview: assertString(raw.overview, `${id}.overview`),
    rulesSummary: assertStringArray(raw.rulesSummary ?? [], `${id}.rulesSummary`),
    skeletonCode: typeof raw.skeletonCode === 'string' ? raw.skeletonCode : '',
    solutionCode: typeof raw.solutionCode === 'string' ? raw.solutionCode : '',
    techniqueNotes: assertStringArray(raw.techniqueNotes ?? [], `${id}.techniqueNotes`),
    parts,
  };
}

function assertNumber(v: unknown, field: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
    throw new Error(`Expected a whole number for ${field}`);
  }
  return v;
}

function assertUrl(v: unknown, prefix: string, field: string): string {
  const url = assertString(v, field);
  if (!url.startsWith(prefix)) throw new Error(`${field} must start with ${prefix}`);
  return url;
}

const REAL_PAPER_FILES = 'https://www.doc.ic.ac.uk/~ajf/haskelltests/';
const REAL_PAPER_PAGES = 'https://wp.doc.ic.ac.uk/ajf/';

export function validateRealPaper(raw: unknown, ctx: string): RealPaper {
  if (!isObject(raw)) throw new Error(`Real paper must be an object (${ctx})`);
  const id = assertString(raw.id, `${ctx}.id`);
  const year = assertNumber(raw.year, `${id}.year`);
  if (!id.startsWith(`real-${year}-`)) throw new Error(`${id}: id must start with real-${year}-`);
  const stars = assertNumber(raw.stars, `${id}.stars`);
  if (stars < 1 || stars > 3) throw new Error(`${id}: stars must be 1 to 3`);

  const list = (v: unknown, field: string): unknown[] => {
    if (!Array.isArray(v) || v.length === 0) throw new Error(`Expected a non-empty list for ${field}`);
    return v;
  };

  const parts = list(raw.parts, `${id}.parts`).map((p, idx): RealPaperPart => {
    const at = `${id}.parts[${idx}]`;
    if (!isObject(p)) throw new Error(`Invalid ${at}`);
    const part: RealPaperPart = {
      id: assertString(p.id, `${at}.id`),
      label: assertString(p.label, `${at}.label`),
      title: assertString(p.title, `${at}.title`),
      marks: assertNumber(p.marks, `${at}.marks`),
      bonusMarks: assertNumber(p.bonusMarks ?? 0, `${at}.bonusMarks`),
      summary: assertString(p.summary, `${at}.summary`),
      questions: list(p.questions, `${at}.questions`).map((q, qi) => {
        if (!isObject(q)) throw new Error(`Invalid ${at}.questions[${qi}]`);
        return {
          name: assertString(q.name, `${at}.questions[${qi}].name`),
          marks: assertNumber(q.marks ?? 0, `${at}.questions[${qi}].marks`),
          bonusMarks: assertNumber(q.bonusMarks ?? 0, `${at}.questions[${qi}].bonusMarks`),
        };
      }),
      tests: p.tests === undefined ? [] : validateTests(p.tests, at),
      testNote: p.testNote === undefined ? undefined : assertString(p.testNote, `${at}.testNote`),
      extraImports: p.extraImports
        ? assertStringArray(p.extraImports, `${at}.extraImports`)
        : undefined,
    };
    for (const t of part.tests) {
      if (t.name.startsWith('Bonus: ') !== (t.bonus === true)) {
        throw new Error(`${at}: only a bonus test may be named 'Bonus: …', and each must be ('${t.name}')`);
      }
    }
    for (const key of ['marks', 'bonusMarks'] as const) {
      const sum = part.questions.reduce((n, q) => n + q[key], 0);
      if (sum !== part[key]) throw new Error(`${at}: question ${key} sum to ${sum}, not ${part[key]}`);
    }
    return part;
  });

  const totalMarks = assertNumber(raw.totalMarks, `${id}.totalMarks`);
  const cappedFrom =
    raw.cappedFrom === undefined ? undefined : assertNumber(raw.cappedFrom, `${id}.cappedFrom`);
  const sum = parts.reduce((n, p) => n + p.marks, 0);
  if (sum !== (cappedFrom ?? totalMarks) || sum < totalMarks) {
    throw new Error(`${id}: part marks sum to ${sum}, expected ${cappedFrom ?? totalMarks}`);
  }

  return {
    id,
    year,
    title: assertString(raw.title, `${id}.title`),
    stars,
    recommended: raw.recommended === true,
    durationMinutes: 180,
    totalMarks,
    cappedFrom,
    pageUrl: assertUrl(raw.pageUrl, REAL_PAPER_PAGES, `${id}.pageUrl`),
    pdfUrl: assertUrl(raw.pdfUrl, REAL_PAPER_FILES, `${id}.pdfUrl`),
    overview: assertString(raw.overview, `${id}.overview`),
    note: raw.note === undefined ? undefined : assertString(raw.note, `${id}.note`),
    resources: (raw.resources === undefined ? [] : list(raw.resources, `${id}.resources`)).map(
      (r, idx) => {
        if (!isObject(r)) throw new Error(`Invalid ${id}.resources[${idx}]`);
        return {
          label: assertString(r.label, `${id}.resources[${idx}].label`),
          url: assertUrl(r.url, REAL_PAPER_FILES, `${id}.resources[${idx}].url`),
        };
      },
    ),
    parts,
  };
}

/** Validates papers.yaml as a whole. */
export function validateRealPapers(raw: unknown): RealPaper[] {
  if (!isObject(raw) || !Array.isArray(raw.papers)) {
    throw new Error("real-papers/papers.yaml must have a 'papers' list");
  }
  const papers = raw.papers.map((p, idx) => validateRealPaper(p, `papers.yaml#${idx}`));
  if (new Set(papers.map((p) => p.id)).size !== papers.length) {
    throw new Error('Duplicate id in real-papers/papers.yaml');
  }
  return papers;
}

export function validateTechniqueGuide(raw: unknown): TechniqueGuide {
  if (!isObject(raw)) throw new Error('technique.yaml must be an object');
  const title = assertString(raw.title, 'technique.title');
  const lead = assertString(raw.lead, 'technique.lead');
  const examMetaRaw = Array.isArray(raw.examMeta) ? raw.examMeta : [];
  const examMeta = examMetaRaw.map((m, idx) => {
    if (!isObject(m)) throw new Error(`Invalid examMeta[${idx}]`);
    return {
      label: assertString(m.label, `examMeta[${idx}].label`),
      value: assertString(m.value, `examMeta[${idx}].value`),
    };
  });

  const sectionsRaw = Array.isArray(raw.sections) ? raw.sections : [];
  if (sectionsRaw.length === 0) throw new Error('technique.yaml must have sections');

  const sections: TechniqueSection[] = sectionsRaw.map((s, sIdx) => {
    if (!isObject(s)) throw new Error(`Invalid section[${sIdx}]`);
    const rulesRaw = Array.isArray(s.rules) ? s.rules : [];
    const rules: TechniqueRule[] = rulesRaw.map((r, rIdx) => {
      if (!isObject(r)) throw new Error(`Invalid rule[${rIdx}] in section ${sIdx}`);
      const tag = r.tag === 'spec' ? 'spec' : 'advice';
      let compare: TechniqueCompare | undefined;
      if (isObject(r.compare)) {
        compare = {
          badLabel: assertString(r.compare.badLabel, `compare.badLabel`),
          badCode: assertString(r.compare.badCode, `compare.badCode`),
          goodLabel: assertString(r.compare.goodLabel, `compare.goodLabel`),
          goodCode: assertString(r.compare.goodCode, `compare.goodCode`),
        };
      }
      return {
        id: assertString(r.id, `section[${sIdx}].rules[${rIdx}].id`),
        tag,
        title: assertString(r.title, `section[${sIdx}].rules[${rIdx}].title`),
        summary: assertString(r.summary, `section[${sIdx}].rules[${rIdx}].summary`),
        bullets: r.bullets ? assertStringArray(r.bullets, `rule.bullets`) : undefined,
        code: typeof r.code === 'string' ? r.code : undefined,
        compare,
      };
    });
    return {
      id: assertString(s.id, `sections[${sIdx}].id`),
      title: assertString(s.title, `sections[${sIdx}].title`),
      intro: assertString(s.intro, `sections[${sIdx}].intro`),
      rules,
    };
  });

  return { title, lead, examMeta, sections };
}
