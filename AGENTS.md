# AGENTS.md — imperial-haskell-prep

You are building a static revision website for a first-year Imperial JMC student
who **already knows Haskell** and is preparing for the COMP40009 Haskell Final
Test on **Wednesday 6 January 2027 at 13:00 GMT**, in Lexis (closed-book, GHCi
available, no Hoogle).

Read, in this order:

1. `docs/scientia-and-ed.md` — real staff rules and examinable topics
2. `docs/architecture.md` — verified GHCi API and wrappers
3. `docs/design-tokens.css` — visual system to reuse
4. `docs/PHASE1.md` — what to implement now

## Product tone

Revision and exam technique, not a beginner tutorial. No "what is a list".
Short, sharp, accurate. Every page should help someone sit a 3-hour Lexis test.

## Design

A textbook with a workbench. Reading pages: calm serif column. Working pages
(GHCi, write-drills, exams): two-pane workbench that fills the window.
Reuse the token colours exactly. Light and dark. Keyboard first
(Cmd/Ctrl+Enter runs; `[` / `]` prev/next; `/` jump; `?` shortcuts).
Status never relies on colour alone. Axe contrast is a requirement.

## Engineering rules

- Work only in this repository.
- TypeScript, no `any` unless unavoidable.
- Do not invent a backend. The only network calls are to `play.haskell.org`.
- Rate-limit playground requests (1.5s site-wide gap), support cancel, and
  surface compile errors in the editor gutter.
- Pin GHC **9.8.4**.
- Content lives in YAML with a typed schema.
- After implementing, run `npm install`, typecheck, and a production build.
  Fix errors you introduced.
- Do not commit `node_modules` or secrets.
- Do not include solutions to Imperial assessed labs or verbatim exam papers.
  Original practice material only, inspired by the *skills* staff named.

## Phase 1 scope (you)

Ship a working, deployable app: design system, routing, home countdown,
full GHCi engine + workbench, full Technique guide, drill engine + **sample**
drills (at least two per topic, mixed types), exam workbench + **one complete
sample paper** (can be Paper 1 skeleton with at least two parts, tests, hints,
and a reference solution), GitHub Actions Pages workflow, Playwright smoke +
axe on main routes. Later work will expand drills to 55–65 and add Papers 2–3.
