import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';
import {
  validateDrill,
  validateExamPaper,
  validateRealPapers,
  validateTechniqueGuide,
} from '../src/content/schema';
import { TOPICS } from '../src/lib/nav';

const ROOT = process.cwd();
const CONTENT_DIR = join(ROOT, 'src', 'content');

function loadYaml(path: string): unknown {
  return yaml.load(readFileSync(path, 'utf8'));
}

/** Every object key anywhere in a parsed YAML value. */
function flattenKeys(value: unknown, out: Record<string, true> = {}): Record<string, true> {
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      out[key] = true;
      flattenKeys(child, out);
    }
  }
  return out;
}

function main(): void {
  // 1. Validate Technique guide
  const technique = validateTechniqueGuide(
    loadYaml(join(CONTENT_DIR, 'technique.yaml')),
  );
  console.log(
    `✓ technique.yaml valid (${technique.sections.length} sections, ${technique.sections.reduce((n, s) => n + s.rules.length, 0)} rules)`,
  );

  // 2. Validate stdlib reference
  const stdlibRaw = loadYaml(
    join(CONTENT_DIR, 'reference', 'stdlib.yaml'),
  ) as { modules?: Array<{ module?: string; entries?: unknown[] }> };
  const requiredModules = [
    'Prelude',
    'Data.List',
    'Data.Maybe',
    'Data.Either',
    'Data.Char',
    'Data.Map',
    'Data.Set',
    'Control.Applicative',
    'Control.Monad',
    'Data.Foldable',
  ];
  const modules = stdlibRaw?.modules ?? [];
  const modNames = new Set(modules.map((m) => m.module));
  for (const req of requiredModules) {
    if (!modNames.has(req)) {
      throw new Error(`Missing required stdlib module '${req}' in stdlib.yaml`);
    }
  }
  const entryCount = modules.reduce((n, m) => n + (m.entries?.length ?? 0), 0);
  console.log(
    `✓ stdlib.yaml valid (${modules.length} modules, ${entryCount} entries)`,
  );

  // 3. Validate all drill files & verify >= 2 drills per topic
  const drillsDir = join(CONTENT_DIR, 'drills');
  const drillFiles = readdirSync(drillsDir)
    .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
    .sort();
  const seenIds = new Set<string>();
  const countByTopic = new Map<string, number>();

  for (const file of drillFiles) {
    const raw = loadYaml(join(drillsDir, file)) as { drills?: unknown[] };
    if (!raw || !Array.isArray(raw.drills)) {
      throw new Error(`Expected 'drills' array in ${file}`);
    }
    raw.drills.forEach((item, idx) => {
      const drill = validateDrill(item, `${file}#${idx}`);
      if (seenIds.has(drill.id)) {
        throw new Error(`Duplicate drill id '${drill.id}' in ${file}`);
      }
      seenIds.add(drill.id);
      countByTopic.set(drill.topic, (countByTopic.get(drill.topic) ?? 0) + 1);
    });
  }

  for (const topic of TOPICS) {
    const count = countByTopic.get(topic.id) ?? 0;
    if (count < 2) {
      throw new Error(
        `Topic '${topic.id}' has only ${count} drills (Phase 1 requires >= 2 per topic)`,
      );
    }
  }
  console.log(
    `✓ drills valid (${seenIds.size} drills across all ${TOPICS.length} topics)`,
  );

  // 4. Validate exams
  const paperFiles = readdirSync(join(CONTENT_DIR, 'exams'))
    .filter((f) => /^paper\d+\.yaml$/.test(f))
    .sort();
  const summaries: string[] = [];
  const paperIds = new Set<string>();
  for (const file of paperFiles) {
    const paper = validateExamPaper(loadYaml(join(CONTENT_DIR, 'exams', file)), file);
    if (paperIds.has(paper.id)) throw new Error(`Duplicate paper id '${paper.id}'`);
    paperIds.add(paper.id);
    if (paper.status !== 'ready' || paper.parts.length < 3) {
      throw new Error(`${file} must be ready and contain at least 3 parts`);
    }
    const sum = paper.parts.reduce((acc, part) => acc + part.marks, 0);
    if (sum !== paper.totalMarks) {
      throw new Error(`${file}: part marks sum to ${sum}, expected ${paper.totalMarks}`);
    }
    summaries.push(`Paper ${paper.number}: ${paper.parts.length} parts, ${paper.totalMarks} marks`);
  }
  console.log(`✓ exams valid (${summaries.join('; ')})`);

  // 5. Validate the real past papers: metadata, starters, and what must stay out of the repo
  const realDir = join(CONTENT_DIR, 'real-papers');
  const realRaw = loadYaml(join(realDir, 'papers.yaml'));
  const realPapers = validateRealPapers(realRaw);
  const years = realPapers.map((p) => p.year).sort((a, b) => a - b);
  if (years.join() !== Array.from({ length: 17 }, (_, i) => 2009 + i).join()) {
    throw new Error(`Real papers must cover 2009-2025 once each, found ${years.join(', ')}`);
  }
  if (/solution/i.test(JSON.stringify(Object.keys(flattenKeys(realRaw))))) {
    throw new Error('papers.yaml must not contain solutions: the author does not publish any');
  }
  const starters = readdirSync(join(realDir, 'starters')).sort();
  const wanted = realPapers.map((p) => `${p.id}.hs`).sort();
  if (starters.join() !== wanted.join()) {
    throw new Error(`Starter files do not match papers.yaml: ${starters.join(', ')}`);
  }
  for (const paper of realPapers) {
    if (paperIds.has(paper.id)) throw new Error(`Duplicate paper id '${paper.id}'`);
    const code = readFileSync(join(realDir, 'starters', `${paper.id}.hs`), 'utf8');
    if (
      !code.startsWith('-- Starter code by Tony Field, Imperial College London') ||
      !code.includes('https://wp.doc.ic.ac.uk/ajf/haskell-tests/')
    ) {
      throw new Error(`${paper.id}.hs must start with the credit to its author`);
    }
  }
  const pdfs = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.pdf'], {
    encoding: 'utf8',
  }).trim();
  if (pdfs) throw new Error(`Past-paper PDFs must stay on Imperial's server, found: ${pdfs}`);
  const tested = realPapers.flatMap((p) => p.parts).filter((p) => p.tests.length > 0).length;
  const partCount = realPapers.reduce((n, p) => n + p.parts.length, 0);
  console.log(
    `✓ real past papers valid (${realPapers.length} papers, ${partCount} parts, ${tested} with unofficial tests)`,
  );
}

main();
