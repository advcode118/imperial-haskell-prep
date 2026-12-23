# imperial-haskell-prep

Unofficial revision site for the Imperial College London COMP40009 Haskell Final Test
(Wed 6 Jan 2027, 13:00 GMT). Written for someone who already knows Haskell: drills,
timed long questions, exam technique, and an in-browser GHCi workbench.

Live site: <https://advcode118.github.io/imperial-haskell-prep/>

This is an unofficial study aid. It practises the same skills the exam rewards; it
does not contain the unpublished exam specification or solutions to assessed lab work.
Past papers are shown from Imperial's own server and credited to their author; this
repository holds no copies of them and no solutions to them.

## What's in it

- **GHCi workbench** (`#/ghci`) — module editor plus an interactive REPL backed by
  the public Haskell Playground (GHC 9.8.4), with `:t`, `:k`, `:browse`, `:doc`,
  `:info`, session bindings, and closed-book stdlib docs.
- **Drills** (`#/drills`) — exam-critical topics (trees, `Data.Map`/`Data.Set`,
  folds, Functors/Applicatives/Monads, applicative parsing, typeclasses, efficiency
  and compilation safety, GHCi detective work).
- **Timed papers** (`#/exams`) — six original 3-hour Lexis-style practice papers, plus a
  separate group of 17 real past papers.
- **Real past papers** (`#/exams`, second group) — the January tests by
  [Tony Field, Imperial College London](https://wp.doc.ic.ac.uk/ajf/haskell-tests/), 2009
  to 2025. The specification PDF is embedded from Imperial's server beside the author's
  starter code, which is adapted to compile as one module
  ([list of changes](docs/real-papers-starter-changes.md)). Six papers (2013 and
  2021 to 2025) have unofficial tests, written for this site; the rest have none yet. The
  author does not publish solutions.
- **Exam technique** (`#/technique`) — staff rules from Ed Discussion (compilation
  safety, efficiency marks, Lexis workflow).

Progress is stored in the browser's `localStorage` only. There are no accounts.

## Run locally

Needs Node 22 or later.

```bash
npm install
npm run dev        # http://localhost:5173/imperial-haskell-prep/
```

| Command | What it does |
| --- | --- |
| `npm run check` | Typecheck, content schema, GHC verification, production build, Playwright + axe |
| `npm run test:e2e` | Playwright only (against `dist/` via `vite preview`; playground is mocked) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:content` | Schema and inventory checks |
| `npm run check:haskell` | Compiles and runs every drill starter/solution and exam skeleton/solution, and every real past paper's starter code against our unofficial tests, with local GHC 9.8.4 (`HASKELL_CHECK=skip` to skip locally) |
| `npm run check:real-solutions` | Local only: checks the unofficial tests against solutions kept outside the repo (`PRIVATE_SOLUTIONS_DIR`) |
| `npm run build` / `npm run preview` | Production build into `dist/` |

The site is a static Vite + React + TypeScript build using hash routing, deployed
to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.
