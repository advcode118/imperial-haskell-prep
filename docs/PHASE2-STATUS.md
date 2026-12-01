# Phase 2 status

Phase 2 adds content, real GHC verification, and a design pass on top of Phase 1.

## Content

### Drills: 62 (was 18)

All 18 Phase 1 drills are kept unchanged; 44 are new. Every id is unique.

| Topic | Total | write | refactor | predict | mc |
| --- | ---: | ---: | ---: | ---: | ---: |
| Trees & Recursive ADTs | 8 | 5 | 1 | 2 | 0 |
| Data.Map & Data.Set | 10 | 5 | 1 | 1 | 3 |
| Higher-Order Functions, Folds & Foldable | 7 | 3 | 1 | 2 | 1 |
| Functors, Applicatives & Monads | 9 | 4 | 0 | 3 | 2 |
| Applicative Parsing & Combinators | 8 | 4 | 1 | 2 | 1 |
| Typeclasses, Record Syntax & Algebraic Modeling | 6 | 3 | 0 | 1 | 2 |
| Efficiency, Laziness & Compilation-Safety | 6 | 1 | 2 | 0 | 3 |
| GHCi Closed-Book Detective | 8 | 1 | 0 | 3 | 4 |
| **Total** | **62** | **26** | **6** | **14** | **16** |

Every write/refactor drill has a `= undefined` starter, a reference solution, hidden
equality and/or QuickCheck tests in the existing `##PASS` harness format, and a GHCi sample.

### Papers

| Paper | Title | Parts (marks) | Skills |
| --- | --- | --- | --- |
| 1 | Binomial Priority Forest Engine | 20 / 30 / 25 / 25 | Unchanged except one Part 4 test (below) |
| 2 | Dependency & Constraint Solver | 20 / 20 / 25 / 35 | `Map Pkg (Set Pkg)` graphs, reverse graph, transitive closure, Kahn topological order with a `Set` ready queue, cycle reporting with `Either`, build layers, fixpoint domain propagation (`Pin`/`Exclude`/`Below`/`Differ`), smallest-domain-first backtracking with `asum`, install plan in the `Either String` monad |
| 3 | Mini-DSL Parser & State Evaluator | 25 / 25 / 25 / 25 | Hand-written `Functor`/`Applicative`/`Monad`/`Alternative` for `Parser`, tokens and keywords, `chainl1` precedence grammar, statements with `while`, constant folding, a hand-written `Eval` (state + `Either`) monad, fuel-limited interpreter |

Both new papers are original, 3 hours, 100 marks, with skeletons, per-part specs and
requirements, live tests (including QuickCheck properties), progressive hints, a reference
solution, and technique notes. The "coming soon" placeholders are removed.

**Paper 1 fix:** the Part 4 test *Re-enqueue clears cancellation for every queued job with
that jobId* expected `Job 3` to dispatch second. Per the spec, re-enqueueing `sync` un-cancels
the earlier `Job 2 "sync"`, which has the smaller priority, so the expected value is now
`[Job 1 "sync", Job 2 "sync"]`, matching the reference solution. `check:haskell` found this.

## `npm run check:haskell`

`scripts/check-haskell.ts` loads all drill and exam YAML, and for every write/refactor drill
and every ready paper builds a `Main.hs` with the same `buildTestHarnessProgram` the browser
uses, then compiles it with local `ghc` (`-O0`) and runs it:

- **starter / skeleton**: must compile (tests are expected to hit `undefined`);
- **solution**: must compile and every test must print `##PASS`.

Jobs run in parallel (one per CPU). Failures print the GHC error or the failing
test with expected/actual.

- `GHC=/path/to/ghc` picks a compiler; the script refuses anything other than 9.8.x.
- `HASKELL_CHECK_ONLY=<substring>` limits the run to matching labels (for example `paper-2`).
- `HASKELL_CHECK=skip` skips the check locally when GHC is not installed. It is rejected when
  `CI` is set, so CI always runs it.
- QuickCheck and containers must be visible to `ghc`: `cabal install --lib QuickCheck containers` (a `--lib` install of QuickCheck alone writes a GHC environment file that hides `containers`).

`npm run check` is now `typecheck → check:content → check:haskell → build → test:e2e`.
`check:content` also validates every `paperN.yaml` and checks that part marks sum to the total.

## CI

`.github/workflows/deploy.yml` adds `haskell-actions/setup@v2` with GHC `9.8.4` and
`cabal update && cabal install --lib QuickCheck containers` before `npm run check`. Node setup, npm
install, the Playwright browser install, and the Pages deploy are unchanged.

## Design changes

- Content Markdown is now rendered: inline `code`, **bold**, *em*, lists, and indented code
  blocks in drill prompts, hints, explanations, choices, and exam specs. Previously raw
  backticks and asterisks were shown.
- Home: eyebrow and display title, 2×2 study grid (no orphan card), counts for all papers.
- Exams: editorial numbered list with per-part titles, mark weights, and pass marks
  (✓/○ plus screen-reader text), instead of cards with "coming soon" badges.
- Exam workbench: part tabs show "20 marks" instead of the ambiguous "20m"; the editor file
  name comes from the paper's module (`DepSolver.hs`, `MiniDsl.hs`); slightly tighter type in
  the spec pane with small-caps section labels.
- Drills: the index groups drills by topic with headings and counts; rows are ruled lines
  rather than boxed cards.
- Sidebar exam count shows the number of papers; breadcrumbs and quick jump strip Markdown.
- Workbench routes are lazy-loaded, so CodeMirror is no longer in the Home bundle
  (main chunk 968 kB → 464 kB).

All colour and type still comes from `src/styles/tokens.css`; light and dark both pass axe.

## Tests and checks run

- `npm run typecheck`, `npm run check:content`, `npm run check:haskell` (all 32 drill programs ×2 and
  3 papers ×2 on GHC 9.8.4), `npm run build`, `npm run test:e2e`, then `npm run check` end to end.
- Playwright: 27 tests. New: axe (light + dark) on Papers 2 and 3, a new write drill, and a new
  predict drill; a smoke test that opens Papers 2 and 3, switches parts, runs a new write drill
  against the mocked playground, and answers a new MC drill.

## Known limitations

- `check:haskell` runs locally with GHC, not against play.haskell.org, so a library that
  exists locally but not on the playground would not be caught. Only `base`, `containers`,
  and QuickCheck are used.
- Starter and skeleton runs only check compilation; they do not assert that tests fail.
- Inline Markdown is a deliberately small subset; nested emphasis inside code is not supported.
