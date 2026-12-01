# Phase 1 Status — imperial-haskell-prep

## Shipped in Phase 1

### Core stack & deployment
- **Vite 8 + React 19 + TypeScript (strict) + React Router 7** with `HashRouter` and `base: '/imperial-haskell-prep/'`.
- **Custom YAML Vite plugin** (`vite.config.ts`) + typed runtime validators (`src/content/schema.ts`, `scripts/check-content.ts`).
- **GitHub Actions Pages workflow** (`.github/workflows/deploy.yml`) running Node 22, `npm ci`, Playwright Chromium, `npm run check`, and `actions/upload-pages-artifact` + `actions/deploy-pages@v4` on pushes to `main`.

### Design system & accessibility
- Exact token colours reused verbatim from `docs/design-tokens.css` (`src/styles/tokens.css`, `site.css`, `app.css`), supporting Light, Dark, and System theme persistence (`ihp:theme`).
- Self-hosted variable fonts: Source Serif 4, Inter, and JetBrains Mono (`@fontsource-variable/*`).
- Textbook prose column on reading pages; full-height two-pane workbench on GHCi, write-drills, and exams, collapsing to tabs with a sticky bottom Run bar below 960px.
- Keyboard-first UX: `Ctrl/Cmd+Enter` to run/eval, `[` / `]` prev/next drill or exam part, `/` quick jump modal, `?` keyboard shortcuts modal, `Up`/`Down` REPL history, skip link, visible focus, `prefers-reduced-motion`, and symbol+text status indicators.

### Interactive GHCi engine & workbench (`/#/ghci`)
- Playground client (`src/lib/runner.ts`) targeting `POST https://play.haskell.org/submit` pinned to **GHC 9.8.4** (`opt: "O1"` for runs, `"O0"` for `:t`/`:k`), with site-wide **1.5s rate-limit spacing**, request cancellation (`AbortController`), clean unreachable/rate-limit states, and GHC diagnostic line-offset clamping into CodeMirror 6's lint gutter.
- Full GHCi session engine (`src/lib/ghci.ts`): expression evaluation (with automatic IO retry), persistent session `let`/function bindings, `:t`/`:type`, `:k`/`:kind`, `:load`/`:r`/`:reload`, `:clear`/`:reset`, `:help`, optional `stdin` temp-handle shim, and 5 exam-relevant presets (Trees/folds, Data.Map/Data.Set, Applicative parser, State evaluator, QuickCheck).
- Curated **offline** stdlib reference (`src/content/reference/stdlib.yaml`, 112 entries across 10 modules: `Prelude`, `Data.List`, `Data.Maybe`, `Data.Either`, `Data.Char`, `Data.Map`, `Data.Set`, `Control.Applicative`, `Control.Monad`, `Data.Foldable`) powering `:browse`, `:doc`, and `:info`/`:i` with live `:t` fallback.

### Pages & content
- **Home (`/#/`)**: Live countdown to Wednesday 6 January 2027, 13:00 GMT (Europe/London), progress counts from `localStorage` (`ihp:`), "Continue where you left off" banner, and Lexis exam summary.
- **Exam Technique (`/#/technique`)**: Complete guide (`src/content/technique.yaml`, 5 sections, 14 `SPEC`/`ADVICE` rules) covering every staff rule from `docs/scientia-and-ed.md` (compilation safety with `= undefined` + `{- ... -}`, test-file replacement, GHCi `:browse`/`:doc`/`:i`/`:t` workflow, the 2 efficiency penalty cases with `combinedPalindrome` before/after, 10-line rule, Lexis `git init` & UK keyboard `setxkbmap us`, and January Final syllabus warnings).
- **Drills (`/#/drills`)**: Full drill engine with topic/difficulty/type/status filters, random exam-drill mode, embedded GHCi, hidden `##PASS`/`##FAIL`/`##ERROR`/`##DONE` test harness (including QuickCheck), and **18 original drills** (at least 2 in each of the 8 topics, mixed `write`, `refactor`, `predict`, `mc`).
- **Timed Exams (`/#/exams`, `/#/exams/paper-1`)**: 3-hour (or custom preset) countdown timer, focus mode, auto-saved skeleton editor, per-part & full-suite live tests, embedded GHCi, progressive hints, and revealed reference solution with technique notes. Ships complete original **Paper 1 — Binomial Priority Forest Engine** (4 parts, 100 marks, covering `BTree`/`Foldable`, O(log n) forest merges, `unfoldr` heapsort + QuickCheck, and `Data.Map`/`Data.Set` lazy-deletion job scheduler), plus Phase 2 placeholders for Papers 2 & 3.

### Verification
- `npm run typecheck` (`tsc --noEmit`): passed with 0 errors.
- `npm run check:content`: passed (technique, 10 stdlib modules / 112 entries, 18 drills across 8 topics, Paper 1).
- `npm run build`: clean production bundle in `dist/` at base `/imperial-haskell-prep/`.
- `npm run test:e2e`: 18 Playwright tests passed (smoke on all routes, responsive mobile tabs, offline & mocked live GHCi + test harness, and `@axe-core/playwright` WCAG 2.1 AA checks in both light and dark modes with 0 serious/critical violations).

## Leftovers for Phase 2
1. **Expand drills** from 18 to 55–65 across all 8 topics (more `refactor`, Applicative/Monad, `Data.Map`/`Data.Set`, and GHCi Detective drills).
2. **Author Papers 2 & 3** (Constraint Grid Solver & Propagation; Expression Language Parser & Monadic Evaluator) with full skeletons, tests, hints, and solutions.
3. **Implement `scripts/check-haskell.ts`** to compile every drill starter/solution and exam skeleton/solution against GHC 9.8.4 (local GHC in CI or rate-limited playground check) and verify 100% pass rate.
4. Optional bundle splitting (dynamic import for CodeMirror/workbench routes) to keep initial JS chunk under 500 kB.
