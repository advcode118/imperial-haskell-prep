# Phase 1 implementation brief

Build a complete, deployable Vite + React 19 + TypeScript app in this repo so
`npm run build` produces a static site at base path `/imperial-haskell-prep/`.

## Must-have pages

### Home `/#/`
- Title and one-sentence purpose (unofficial revision for the 40009 Haskell Final Test).
- **Live countdown** to Wednesday 6 January 2027, 13:00 Europe/London (GMT).
- Cards to GHCi, Drills, Exams, Technique, with progress counts from localStorage.
- "Continue where you left off" if progress exists.
- Short "how this exam works" (3-hour Lexis, closed-book, GHCi yes, Hoogle no).
- Theme toggle in the chrome (light / dark / follow system until chosen).

### GHCi workbench `/#/ghci`
Split view:
- Left/top: Module Editor (CodeMirror 6, Haskell highlighting, diagnostics).
- Right/bottom: Interactive GHCi REPL panel (prompt, output, history).
- Controls: Load (`:load` / `:r`), Run `main`, Clear/Reset, GHC 9.8.4 label.
- Stdin box (use the verified stdin shim when non-empty).
- Presets (load into the editor, confirm if dirty):
  1. Trees / folds
  2. Data.Map / Data.Set
  3. Applicative parser sketch
  4. Monadic / State evaluator sketch
  5. QuickCheck property
- Keyboard: Ctrl/Cmd+Enter sends the current REPL line (or runs main if focus is in the editor). Up/Down walks command history.
- Support all commands in `docs/architecture.md`: expressions, `let`/definitions persisted after `:load`, `:t`/`:type`, `:k`/`:kind`, `:browse`, `:doc`, `:info`/`:i`, `:clear`/`:reset`, `:load`/`:r`/`:reload`, `:help`.
- `:browse` / `:doc` / `:i` must work **offline** from a curated stdlib reference covering Prelude, Data.List, Data.Maybe, Data.Either, Data.Char, Data.Map, Data.Set, Control.Applicative, Control.Monad, Data.Foldable — exact-ish signatures, one-paragraph docs, a short example. This teaches the closed-book Lexis workflow. For names not in the catalogue, fall back to a live `:t`.
- Clean loading, error, unreachable, and rate-limit states. Never hang the UI.

### Technique `/#/technique`
A well-written exam-technique and Lexis survival guide that includes **every staff rule** in `docs/scientia-and-ed.md`:
- GHCi closed-book lookup workflow (`:browse` → `:doc`/`:info` → `:t`)
- Compilation-safety: never submit non-compiling code; `foo = undefined` plus `{- broken attempt -}`; never delete required top-level signatures
- Efficiency marks: asymptotic complexity and factoring duplicate work into `where`/`let`, with a real before/after like `combinedPalindrome` / `xs ++ ys == reverse (xs ++ ys)`
- Simplicity: if a function is >10 lines, rethink with stdlib/folds
- Lexis workflow: read the whole spec, paper-trace, `git init`, UK keyboard `|` gotcha (`setxkbmap us`), test file is replaced on submission
- Priority: maintainability → readability → efficiency; composition is for readability
- High-yield staff warnings: Functors/Applicatives/Monads may appear; Data.Map/Data.Set will; trees always appear; Jamie recommends binomial heaps as practice
Use clear headings, short examples, and `spec` vs `advice` labelling where useful. This page can be complete in Phase 1 (do not leave it as a stub).

### Drills `/#/drills`
Engine + **sample content** (at least two drills in each of the 8 topics, mixed types — around 16–20 drills is enough for Phase 1):

Topics:
1. Trees & Recursive ADTs
2. Data.Map & Data.Set
3. Higher-Order Functions, Folds & Foldable
4. Functors, Applicatives & Monads
5. Applicative Parsing & Combinators
6. Typeclasses, Record Syntax & Algebraic Modeling
7. Efficiency, Laziness & Compilation-Safety Refactoring
8. GHCi Closed-Book Detective Drills

Types: `write` (live hidden tests via `##PASS` harness + embedded GHCi), `predict`, `refactor`, `mc`.
UI: topic filter, difficulty, unsolved/missed, random exam-drill mode, progress in `localStorage`.
Write-drills use the workbench (instructions | editor + GHCi + results).

Content must be original, exam-authentic, and pitched at someone who already knows the language.

### Exams `/#/exams`
Workbench for timed papers: 3h (or custom) countdown, multi-part spec with marks, skeleton with `= undefined`, per-part and full-suite live tests, embedded GHCi, progressive hints, reference solution behind a reveal (with technique notes), focus mode.

Phase 1: ship **Paper 1 — Binomial / Priority Forest Engine** as a complete original paper (3 hours, at least three parts, skeletons, tests, hints, idiomatic solution + technique notes). Papers 2 and 3 may appear as "coming soon" cards, or as thin placeholders. Do **not** copy any real Imperial paper verbatim.

## Chrome and quality

- Compact top bar with breadcrumb, theme toggle, skip link, visible focus.
- Sidebar or equivalent nav: Home, GHCi, Drills (topics), Exams, Technique.
- Responsive: below ~960px, workbench panes become tabs; Run sticks to the bottom.
- `prefers-reduced-motion` respected.
- `npm run check` should at least: `tsc --noEmit`, Vite production build, Playwright smoke of all main routes in light and dark, axe with no serious/critical violations (contrast included). Mock `play.haskell.org` in Playwright.
- GitHub Actions workflow `.github/workflows/deploy.yml` matching the Kotlin site: on push to main / PR / workflow_dispatch, Node 22, `npm ci`, Playwright chromium, `npm run check`, then (non-PR) upload `dist` and deploy-pages. Permissions `pages: write` and `id-token: write` on the deploy job.

## Suggested layout

```
package.json, vite.config.ts, tsconfig.json, index.html, playwright.config.ts
.github/workflows/deploy.yml
src/main.tsx, App.tsx, styles/{tokens,site,app}.css
src/lib/{haskell.ts, runner.ts, harness.ts, ghci.ts, reference.ts, store.ts, theme.ts, nav.ts}
src/content/{schema.ts, load.ts, drills/*.yaml, exams/paper1/..., technique.yaml, reference/*.yaml}
src/pages/{Home,Ghci,Drills,Exam,Technique,NotFound}.tsx
src/components/{Layout,Editor,WorkView,RunOutput,Repl,Timer,...}
tests/{smoke,a11y,ghci}.spec.ts
scripts/check-content.ts, scripts/check-haskell.ts (stub ok if it documents the plan)
```

Install real packages (do not leave the lockfile out). After the build works, stop.
Leave a short `docs/PHASE1-STATUS.md` listing what you shipped and any leftovers for Phase 2.
