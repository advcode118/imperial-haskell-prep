import {
  validateDrill,
  validateExamPaper,
  validateRealPapers,
  validateTechniqueGuide,
  type AnyPaper,
  type Drill,
  type ExamPaper,
  type RealPaper,
  type TechniqueGuide,
} from './schema';

import rawTechnique from './technique.yaml';
import rawPaper1 from './exams/paper1.yaml';
import rawPaper2 from './exams/paper2.yaml';
import rawPaper3 from './exams/paper3.yaml';
import rawPaper4 from './exams/paper4.yaml';
import rawPaper5 from './exams/paper5.yaml';
import rawPaper6 from './exams/paper6.yaml';
import rawRealPapers from './real-papers/papers.yaml';

import rawD1 from './drills/01-trees-adts.yaml';
import rawD2 from './drills/02-map-set.yaml';
import rawD3 from './drills/03-hof-folds.yaml';
import rawD4 from './drills/04-fam.yaml';
import rawD5 from './drills/05-parsing.yaml';
import rawD6 from './drills/06-typeclasses-records.yaml';
import rawD7 from './drills/07-efficiency-safety.yaml';
import rawD8 from './drills/08-ghci-detective.yaml';

interface DrillFile {
  drills: unknown[];
}

function loadDrillFiles(files: Array<{ name: string; raw: unknown }>): Drill[] {
  const out: Drill[] = [];
  const seenIds = new Set<string>();
  for (const { name, raw } of files) {
    const fileObj = raw as DrillFile;
    if (!fileObj || !Array.isArray(fileObj.drills)) {
      throw new Error(`Invalid drill file format in ${name}`);
    }
    fileObj.drills.forEach((item, idx) => {
      const drill = validateDrill(item, `${name}#${idx}`);
      if (seenIds.has(drill.id)) {
        throw new Error(`Duplicate drill id '${drill.id}'`);
      }
      seenIds.add(drill.id);
      out.push(drill);
    });
  }
  return out;
}

export const TECHNIQUE_GUIDE: TechniqueGuide = validateTechniqueGuide(rawTechnique);

export const ALL_DRILLS: Drill[] = loadDrillFiles([
  { name: '01-trees-adts.yaml', raw: rawD1 },
  { name: '02-map-set.yaml', raw: rawD2 },
  { name: '03-hof-folds.yaml', raw: rawD3 },
  { name: '04-fam.yaml', raw: rawD4 },
  { name: '05-parsing.yaml', raw: rawD5 },
  { name: '06-typeclasses-records.yaml', raw: rawD6 },
  { name: '07-efficiency-safety.yaml', raw: rawD7 },
  { name: '08-ghci-detective.yaml', raw: rawD8 },
]);

export const ALL_EXAMS: ExamPaper[] = [
  validateExamPaper(rawPaper1, 'paper1.yaml'),
  validateExamPaper(rawPaper2, 'paper2.yaml'),
  validateExamPaper(rawPaper3, 'paper3.yaml'),
  validateExamPaper(rawPaper4, 'paper4.yaml'),
  validateExamPaper(rawPaper5, 'paper5.yaml'),
  validateExamPaper(rawPaper6, 'paper6.yaml'),
];

/** Past papers by Tony Field, newest first. Kept apart from our own practice papers. */
export const REAL_PAPERS: RealPaper[] = validateRealPapers(rawRealPapers);

export function getDrillById(id: string): Drill | undefined {
  return ALL_DRILLS.find((d) => d.id === id);
}

export function getDrillsByTopic(topicId: string): Drill[] {
  return ALL_DRILLS.filter((d) => d.topic === topicId);
}

export function getExamById(paperId: string): AnyPaper | undefined {
  return [...ALL_EXAMS, ...REAL_PAPERS].find((p) => p.id === paperId);
}
