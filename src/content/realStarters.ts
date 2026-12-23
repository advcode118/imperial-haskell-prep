const files = import.meta.glob<string>('./real-papers/starters/*.hs', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The author's starter code for a real paper, adapted to compile as one module. */
export function realPaperStarter(id: string): string {
  const code = files[`./real-papers/starters/${id}.hs`];
  if (code === undefined) throw new Error(`No starter code for ${id}`);
  return code;
}
