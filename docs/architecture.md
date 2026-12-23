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
- `/exams` and `/exams/:paperId` timed exam workbench

CI: Node 22, `npm run check` (typecheck, content schema, production build,
Playwright/axe). Haskell verification of every program can be added in a later
phase; include a stub `check:haskell` script and a GitHub Actions workflow that
deploys `dist` with `actions/upload-pages-artifact` + `actions/deploy-pages@v4`
on push to `main` (same shape as imperial-kotlin-prep). Lighthouse may be
informational, not a deploy gate.

This is an unofficial study aid. No verbatim copyrighted past or current exam
papers, no assessed lab solutions.
