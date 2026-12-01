import rawStdlib from '../content/reference/stdlib.yaml';

export interface StdlibEntry {
  name: string;
  module: string;
  signature: string;
  doc: string;
  example: string;
  fixity?: string;
  instances?: string[];
}

export interface StdlibModuleDoc {
  module: string;
  aliases?: string[];
  summary: string;
  entries: StdlibEntry[];
}

interface RawStdlibFile {
  modules: StdlibModuleDoc[];
}

const stdlibData = rawStdlib as RawStdlibFile;

const MODULES: StdlibModuleDoc[] = Array.isArray(stdlibData?.modules)
  ? stdlibData.modules
  : [];

const ALL_ENTRIES: StdlibEntry[] = MODULES.flatMap((m) => m.entries);

export function listCuratedModules(): StdlibModuleDoc[] {
  return MODULES;
}

function normalizeSymbol(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function resolveModule(nameOrAlias: string): StdlibModuleDoc | undefined {
  const needle = nameOrAlias.trim().toLowerCase();
  return MODULES.find(
    (m) =>
      m.module.toLowerCase() === needle ||
      (m.aliases ?? []).some((a) => a.toLowerCase() === needle),
  );
}

export function formatBrowse(moduleQuery: string): string | null {
  const q = moduleQuery.trim();
  if (!q) {
    const list = MODULES.map((m) => `  ${m.module.padEnd(22)} -- ${m.summary}`).join('\n');
    return `Curated closed-book modules available offline:\n${list}\n\nTry: :browse Data.Map   or   :browse Data.List`;
  }
  const mod = resolveModule(q);
  if (!mod) return null;

  const header = `-- ${mod.module} (${mod.summary})`;
  const body = mod.entries.map((e) => {
    const sym = /^[A-Za-z_]/.test(e.name) ? e.name : `(${e.name})`;
    return `${sym} :: ${e.signature}`;
  });
  return [header, ...body].join('\n');
}

export function findReferenceEntries(query: string): StdlibEntry[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // Handle qualified names like Map.insertWith, M.lookup, Data.Set.union
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < trimmed.length - 1 && /^[A-Z]/.test(trimmed)) {
    const modPart = trimmed.slice(0, dotIdx);
    const symPart = normalizeSymbol(trimmed.slice(dotIdx + 1));
    const mod = resolveModule(modPart);
    if (mod) {
      const exact = mod.entries.filter(
        (e) => normalizeSymbol(e.name) === symPart,
      );
      if (exact.length > 0) return exact;
    }
  }

  const sym = normalizeSymbol(trimmed);
  return ALL_ENTRIES.filter((e) => normalizeSymbol(e.name) === sym);
}

export function formatDoc(query: string): string | null {
  const matches = findReferenceEntries(query);
  if (matches.length === 0) return null;

  return matches
    .map((e) => {
      const sym = /^[A-Za-z_]/.test(e.name) ? e.name : `(${e.name})`;
      const lines = [
        `${sym} :: ${e.signature}`,
        `  -- Defined in ${e.module}`,
        '',
        e.doc,
        '',
        `Example:`,
        `  ${e.example}`,
      ];
      return lines.join('\n');
    })
    .join('\n\n---\n\n');
}

export function formatInfo(query: string): string | null {
  const matches = findReferenceEntries(query);
  if (matches.length === 0) return null;

  return matches
    .map((e) => {
      const sym = /^[A-Za-z_]/.test(e.name) ? e.name : `(${e.name})`;
      const lines = [
        `${sym} :: ${e.signature}`,
        `  \t-- Defined in ‘${e.module}’`,
      ];
      if (e.fixity) {
        lines.push(`${e.fixity} ${e.name}`);
      }
      if (e.instances && e.instances.length > 0) {
        lines.push('-- Common instances / laws:');
        for (const inst of e.instances) {
          lines.push(`  ${inst}`);
        }
      }
      lines.push(`-- ${e.doc}`);
      return lines.join('\n');
    })
    .join('\n\n');
}
