# Imperial 40009 Haskell Final Test — Scientia & Ed Discussion Notes

## Exam Logistics (Wed 6 Jan 2027, 13:00)
- **Format**: 3-hour Lexis/LabTS programming test (same format as 2-hour interim, just longer).
- **Author**: Jamie Willis (new style; 2025/26 final was Sudoku; past Tony Field tests at https://wp.doc.ic.ac.uk/ajf/haskell-tests/).
- **Spec**: Not published until exam starts ("The specification will be available when the exercise starts").
- **Environment**: Lexis lab-machine mode, closed-book, no Hoogle, some VSCode extensions disabled, GHCi / `cabal repl` available. Plain paper provided on request; bring your own pen.
- **Submission**: Test file is replaced with the original on submission (extra tests discarded, no extra marks unless stated).

## Examinable Topics & Syllabus (Scientia 40009 + Ed Staff Posts)
### Lecture Notes on Scientia
- Notes00.pdf – Notes08.pdf (basics, functions, lists, higher-order functions, user-defined types & typeclasses)
- Notes09-Hand / Notes09.lhs
- Notes10-Monads.lhs, Notes11-Monads2.lhs, Notes12-Applicatives.lhs, Notes13-ApplicativeParsing.lhs
- Code files: Automata.lhs, FSM.hs, Foldable.hs, Folds.hs, Monads.hs
- Advanced Programming: Strictness, Monoid-Indexed Trees, Genericer Folds

### Unassessed Exercise Sheets
1. Basics
2. Functions
3. Lists
4. Higher-Order Functions
5. User-Defined Types and Typeclasses
6. Functors, Applicatives, and Monads

### 40009 Haskell PPTs (Tom's marks)
1. Sequences (15/20, A)
2. Cryptography (15/22, B)
3. Macroprocessor (13/20, B)
4. L-Systems (18/30, B)
5. L-Systems Graphics Contest (CW)
6. Calculus (17/20, A*)
7. TicTacToe (pending)
10. Build System (pending)

### Key Staff Warnings for the Jan Final Test (Jamie Willis, Ed #58, #46)
- **Functors, Applicatives, Monads**: NOT assessed on interim, MAY appear on the January Final Test (appeared on 24/25 final). Include `Functor`/`Applicative`/`Monad` instances, `do`-notation, `Maybe`/`Either`/`[]`/State/Parser combinators, functor/monad laws.
- **`Data.Map` and `Data.Set`**: NONE of the old Tony Field past papers included them; they started appearing last year and the 25/26 final has them. Jamie explicitly warned: "Don't be caught out."
- **Trees & Recursive Data Structures**: "All good Haskell tests will end up including trees in some form" (Tony Field -> Jamie). Jamie specifically recommends the **Binomial Heaps** past paper as a great sample.
- **High-leverage stdlib functions highlighted by staff**: `iterate`, `concatMap`, record syntax, folds (`foldr`/`foldl'`), `Foldable`, `Data.List`, `Data.Maybe`, `Data.Map`, `Data.Set`.

## Exam Technique (Staff Advice from Ed #20, #21, #24, #25, #32, #51, #54, #59, #60, #64, #66)
1. **GHCi as your closed-book docs**:
   - `:browse Prelude`, `:browse Data.List`, `:browse Data.Map`, `:browse Data.Set`, `:browse Data.Maybe`
   - `:doc <fn>` / `:info <fn>` for docs, examples, fixity, typeclass instances
   - `:type <fn>` (`:t`) to verify types of stdlib and your own functions
   - `:! clear` (or any shell command) from inside GHCi
   - Workflow when you forget a function name: reason from desired type signature -> `:browse <Module>` -> `:doc`/`info` to verify.
2. **Compilation-safety rule (CRITICAL)**:
   - Compilation penalties are extremely harsh.
   - If a function doesn't compile, NEVER delete it (tests won't compile!). Leave `foo = undefined` and put your broken attempt in `{- ... -}` block comments — commented-out code IS eligible for partial marks.
3. **Efficiency marks**:
   - Only lost in 2 cases: (a) worse asymptotic complexity than optimal (e.g., `O(n)` vs `O(1)` or exponential repeated recursion vs linear), (b) repeated computation not factored into a `where` / `let` binding (e.g., `xs ++ ys == reverse (xs ++ ys)`).
   - Function composition (`f . g`) is for readability/maintainability (GHC fuses anyway). Priority: maintainability -> readability -> efficiency.
4. **Simplicity & structure**:
   - If a function is >10 lines, you're probably overcomplicating it.
   - Break questions into sub-functions and test helpers in GHCi as you go.
   - Copy spec bullets as comments while implementing, then DELETE spec comments before submitting.
5. **Lexis workflow**:
   - Read the whole spec first; trace an example on paper before coding.
   - `git init` locally so you can commit working milestones and `git diff` / reset if needed.
   - If stuck on a part, stub `= undefined`, move on, and come back.
   - Watch out for UK keyboard layout (`|` key); `setxkbmap us` may help.
