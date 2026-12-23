# Architecture (verified 1 Dec 2026)

Default GHC on the playground: **9.8.4** (`opt: "O1"` for `main` and GHCi
expressions, `"O0"` for test suites and `:t`/`:k`).
API: `POST https://play.haskell.org/submit` with JSON `{ code, version, opt, output }`.
`output` is `"run"`. Response: `{ ec, ghcout, sout, serr, timesecs }` or `{ err }`.
CORS is open (`Access-Control-Allow-Origin: *`), including OPTIONS preflight from
`https://advcode118.github.io`. Site-wide minimum gap between requests: **1500 ms**.
The server stops a submission after about **5 s**, compilation included, and answers
HTTP 200 with `{"err":"timeout"}`. Test suites use O0 to stay well under that. If
"Run all parts" still times out, the exam workbench runs each part as its own request
and merges the results (`runPaperSuite` in `src/lib/harness.ts`).
There is no stdin field and no native GHCi process. Emulate a session in the client.

## GHCi wrappers (live-tested on play.haskell.org)

Prepend the module editor contents (after `:load` / `:r`) plus any session `let` bindings.

### `:t` / `:type`

```haskell
{-# LANGUAGE PartialTypeSignatures #-}
{-# OPTIONS_GHC -Werror=partial-type-signatures #-}
module Main where
-- <script + session>
hole :: _
hole = <expr>
main :: IO ()
main = return ()
```

Parse `ghcout` for `Found type wildcard ‘_’ standing for ‘T’`.

### `:k` / `:kind`

```haskell
{-# LANGUAGE PartialTypeSignatures, PolyKinds, KindSignatures #-}
{-# OPTIONS_GHC -Werror=partial-type-signatures #-}
module Main where
import Data.Proxy
x :: Proxy (<Type> :: _)
x = Proxy
main = return ()
```

Parse for `standing for ‘K’`. Do not use `type Hole :: _` (rejected).

### Expression evaluation

1. Try `main = print (<expr>)`
2. If GHC reports an IO mismatch, retry `main = <expr>` (already IO) or `main = <expr> >>= print`

### Definitions

Append to the session, compile with `main = return ()`.

### Stdin shim (optional, for scripts using getLine/getContents)

`System.IO.Temp` + `GHC.IO.Handle.hDuplicate` / `hDuplicateTo` works. Clamp diagnostics
back to user line numbers.

### Tests (drills and exam parts)

No HUnit / Hspec / Tasty on the playground. Generate a hidden harness that prints
`##PASS\tname`, `##FAIL\tname\texpected\tactual`, `##ERROR\tname\tmessage`, then `##DONE`.
Property tests may use `Test.QuickCheck` (available). Available libraries include
`base`, `containers`, `array`, `text`, `mtl`, `transformers`, `extra`, `QuickCheck`,
`random`, `temporary`, `parsec`, `pretty`, `deepseq`. Do not import HUnit/Hspec/Tasty.

### `:browse` / `:doc` / `:info` / `:i`

Use a built-in curated reference for Prelude, Data.List, Data.Maybe, Data.Either,
Data.Char, Data.Map, Data.Set, Control.Applicative, Control.Monad, Data.Foldable
(signatures, short docs, examples, fixity). For user-defined names, fall back to `:t`.

## Site stack

Vite 8 + React 19 + TypeScript + React Router 7, **hash routing**,
`base: '/imperial-haskell-prep/'`. Not Tailwind: hand-rolled CSS from
`docs/design-tokens.css`. CodeMirror 6 (`@uiw/react-codemirror`) with Haskell
syntax (legacy-modes). YAML content compiled by a Vite plugin. Progress in
`localStorage` only (prefix `ihp:`). Fonts: self-hosted Latin subsets of
Source Serif 4, Inter, JetBrains Mono via `@fontsource-variable/*`.

Routes (hash):

- `/` Home (countdown to 2027-01-06T13:00:00Z / Europe/London)
- `/ghci` GHCi workbench
- `/technique` Exam technique & Lexis survival
- `/drills` and `/drills/:topic` and question view
- `/exams` and `/exams/:paperId` timed exam workbench (practice papers `paper-1` to
  `paper-6`, real past papers `real-<year>-<name>`)

CI: Node 22, `npm run check` (typecheck, content schema, production build,
Playwright/axe). Haskell verification of every program can be added in a later
phase; include a stub `check:haskell` script and a GitHub Actions workflow that
deploys `dist` with `actions/upload-pages-artifact` + `actions/deploy-pages@v4`
on push to `main` (same shape as imperial-kotlin-prep). Lighthouse may be
informational, not a deploy gate.

## Real past papers

`src/content/real-papers/papers.yaml` holds the facts about Tony Field's 17 January
tests (2009-2025): links, marks per part and question, and summaries in our own words.
`starters/<id>.hs` holds the author's starter code; `docs/real-papers-starter-changes.md`
logs every change to it. They are typed as `RealPaper` in `src/content/schema.ts` and
kept in `REAL_PAPERS`, apart from `ALL_EXAMS`. Routes are `/exams/real-<year>-<name>`,
and progress goes in the same store under that id.

- **PDF.** The spec pane embeds `https://www.doc.ic.ac.uk/~ajf/haskelltests/<dir>/spec.pdf`
  in an iframe. Imperial sends no `X-Frame-Options` or CSP, so this works, but no CORS
  headers either, so scripts can't read the file. Where the browser reports no PDF viewer,
  or the screen is small or touch-first, the pane shows the link and the parts list
  instead (`src/components/RealSpec.tsx`).
- **Tests.** A part may have `tests` and `extraImports`, in the same form as in a practice
  paper. A part without them says "tests not added yet"; running it sends nothing and
  marks nothing as passed. The tests are ours, written from the specification, and the UI
  says so next to every result. They compare order-free results after sorting, accept each
  answer the specification allows, and check calculus numerically rather than by form.
- **Solutions.** There is no field for one, and `check:content` rejects solution keys and
  PDF files. `check:haskell` compiles each starter with its tests, and checks that every
  test reports a result and that no part passes untouched. To check the tests against real
  answers, keep those outside the repo and run
  `PRIVATE_SOLUTIONS_DIR=<dir> npm run check:real-solutions` (add `-- --playground=2` to time
  them on play.haskell.org too). CI never runs it.
- **Clue solving (2023).** The author's module reads a 736 KB `thesaurus.txt`, which the
  playground doesn't have. The starter holds a 117-entry subset; the change log has the
  measurements behind that.

Playground limits measured on 23 Dec 2026: a 0.91 MB request was accepted, and a 1.24 MB
one was refused with HTTP 413 "Program too large".

This is an unofficial study aid. Real past papers are embedded from Imperial's server and
credited, with no spec text or PDFs copied into the repo and no solutions. No current exam
papers, and no assessed lab solutions.
