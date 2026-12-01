import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';
import {
  validateDrill,
  validateExamPaper,
  validateTechniqueGuide,
} from '../src/content/schema';
import { TOPICS } from '../src/lib/nav';

const ROOT = process.cwd();
const CONTENT_DIR = join(ROOT, 'src', 'content');

function loadYaml(path: string): unknown {
  return yaml.load(readFileSync(path, 'utf8'));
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
}

main();
