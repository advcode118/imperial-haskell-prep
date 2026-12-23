# Changes to the real past papers' starter code

The files in `src/content/real-papers/starters/` are Tony Field's starter code for his
January Haskell tests, from <https://wp.doc.ic.ac.uk/ajf/haskell-tests/> (files under
`https://www.doc.ic.ac.uk/~ajf/haskelltests/<dir>/`). The site and the playground run one
module at a time, so papers with several files are merged. Everything not listed here is
the author's text, unchanged. Every file compiles on GHC 9.8.4 (`npm run check:haskell`).

## Changes made to every file

- A credit comment was added at the top.
- Windows line endings became Unix ones (2014, 2015 and 2018), and blank lines at the
  start and end of each file were trimmed.

## Changes made to every merged paper (2019 to 2025)

- The files are joined in this order: `Types.hs`, the file you work in, then the other
  given files. A heading comment marks where each one starts.
- Only the header of the file you work in is kept as the module header. The other
  `module ... where` lines, and imports of the merged modules, are gone.
- The remaining imports are collected at the top, without duplicates.
- Names that a separate module would have kept to itself are now all in one scope.

## Paper by paper

| Paper | Files | Other changes |
| --- | --- | --- |
| 2009 Binary Decision Diagrams | `bdd/template.hs` | None |
| 2010 Suffix Trees | `suffixtrees/template.hs` | None |
| 2011 Polymorphic Type Inference | `typeinference/template.hs` | None |
| 2012 Labelled Transition Systems | `lts/template.hs` | None. `composeTransitions` has its signature commented out in the original too |
| 2013 Binomial Heaps | `binheaps/template.hs` | None. The PDF says `value` where the template says `key` |
| 2014 Regular Expressions and Finite Automata | `regex/template.hs` | None |
| 2015 Functions, Procedures and Memoisation | `memoisation/template.hs` | None |
| 2016 XML and XSL Transformations | `xml/template.hs` | None. The template still has the `Null` constructor that the PDF dropped |
| 2017 Decision Trees | `decisiontrees/template.hs` | None |
| 2018 Constant Propagation | `ssa/template.hs` | None |
| 2019 SAT Solving | `sat/`: `Types`, `template`, `TestData` | Merged only |
| 2020 Hash Array Mapped Tries | `hamts/`: `Types`, `template`, `HashFunctions`, `Examples` | Merged only |
| 2021 Graph Colouring and Register Allocation | `colouring/`: `Types`, `Alloc`, `Examples` | Merged only |
| 2022 Supercombinators | `supercombinators/`: `Types`, `SC`, `Examples` | Merged only |
| 2023 Cryptic Clue Solving | `cluesolving/`: `Types`, `Solver`, `Clues`, `Examples`, `WordData` | Merged, with a thesaurus subset (below) |
| 2024 Symbolic Integration | `integration/`: `Types`, `Int`, `Examples`, `Utilities` | Merged, with small edits to `Utilities` (below) |
| 2025 Recursive-Descent Parsing | `parsing/`: `Types`, `Parser`, `Lexer`, `Examples` | Merged only |

### 2023 Cryptic Clue Solving

`WordData.hs` reads `thesaurus.txt` (736 KB, 2151 entries) from disk. The playground has
no such file, so:

- `thesaurus` is now `Map.fromList thesaurusSubset`, built from 117 entries kept as text at
  the end of the module (`subsetText`). Their words and synonyms are the author's, rewritten
  from Haskell pairs to `word: synonym, synonym` lines.
- `readWord` and `readSyns` are gone, as are the imports only the file reading needed:
  `System.IO`, `System.IO.Unsafe`, `Data.Text` and `Data.Text.IO`.
- A comment says how to use the full file in a local GHCi.

The subset has every entry that any run of words in the 24 supplied clues can look up, plus
the words in the specification's examples. With a throwaway solver (not in this repo), the
subset and the full file gave the same solutions and parse counts for all 24 clues.

Measured on play.haskell.org on 23 Dec 2026, in the server's own seconds. Its limit is
about 5 s, compilation included.

| Program | Request | Result |
| --- | --- | --- |
| Full thesaurus as a string of the author's lines | 1.24 MB | Refused: HTTP 413, "Program too large" |
| Full thesaurus as a Haskell list, O0 | 0.91 MB | Failed after 4.6 s with no output |
| Full thesaurus repacked as compact text, O0 | 0.57 MB | Ran in 1.2 s |
| Starter with the subset as a Haskell list | 65 KB | 2.2 s at O0, timed out at O1 (which GHCi uses) |
| **Starter with the subset as text (used)** | 53 KB | 1.3 s at O0, 2.1 s at O1 |
| The same with a full solver, solving all 24 clues | 54 KB | 1.6 s at O0, 2.7 s at O1 |

The full file does fit if repacked, but every run and GHCi command would upload more than
half a megabyte, each edit would save as much to `localStorage`, and the whole data file
would have to be copied into this repo. The subset gives the same answers for this paper.

### 2024 Symbolic Integration

- The author's page doesn't link `Int.hs`, the file the specification says to work in. It is
  on the same server, at `integration/Int.hs`, and was used here.
- `Utilities.hs` had its own private `toExpr` and `isConstant`, identical to those in
  `Int.hs`. The second copies are gone.
- `Utilities.hs` hid the Prelude's `gcd` and defined its own for `Rational`. That one is now
  `gcdR`, so `gcd` still means the Prelude's in your code.
- The "do not edit this file" warnings from `Types.hs` and `Utilities.hs` are gone, since
  they would now apply to the file you are meant to edit.
- `Utilities.hs` turns on `OverloadedStrings` and `FlexibleInstances`. They now apply to the
  whole module.
- Its other helpers (`normalise`, `factor`, `less`, `crs` and so on) are now in scope, so
  your own top-level functions need different names. The credit comment says so.
