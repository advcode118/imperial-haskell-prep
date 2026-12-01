export interface ParsedUserModule {
  pragmas: string[];
  imports: string[];
  bodyLines: string[];
  hasMain: boolean;
  /** Number of lines before the first body line in the original source */
  originalBodyStartLine: number;
  totalUserLines: number;
}

/**
 * Splits a user Haskell module into pragmas, top-level imports, and body
 * so we can safely compose it inside a `module Main where` wrapper for
 * play.haskell.org while tracking exact line offsets for diagnostics.
 */
export function splitUserModule(source: string): ParsedUserModule {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const pragmas: string[] = [];
  const imports: string[] = [];
  const bodyLines: string[] = [];

  let inHeader = true;
  let skippingModuleHeader = false;
  let firstBodyIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (inHeader) {
      if (trimmed === '' || trimmed.startsWith('--')) {
        continue;
      }
      if (/^\{-\#.*\#-\}$/.test(trimmed)) {
        pragmas.push(line);
        continue;
      }
      if (/^module\s+/.test(trimmed)) {
        if (!/\bwhere\b/.test(trimmed)) {
          skippingModuleHeader = true;
        }
        continue;
      }
      if (skippingModuleHeader) {
        if (/\bwhere\b/.test(trimmed)) {
          skippingModuleHeader = false;
        }
        continue;
      }
      if (/^import\s+/.test(trimmed)) {
        imports.push(line);
        continue;
      }
      inHeader = false;
      firstBodyIdx = i;
    }

    bodyLines.push(line);
  }

  const hasMain = bodyLines.some((l) => /^main\s*(::|=)/.test(l));

  return {
    pragmas,
    imports,
    bodyLines,
    hasMain,
    originalBodyStartLine: firstBodyIdx === -1 ? lines.length : firstBodyIdx,
    totalUserLines: lines.length,
  };
}

export interface AssembledProgram {
  code: string;
  lineOffset: number;
  maxUserLine: number;
}

/**
 * Assemble a runnable `module Main where` program from user source,
 * extra pragmas/imports, session definitions, and a custom `main` epilogue.
 */
export function assembleProgram(opts: {
  userSource: string;
  extraPragmas?: string[];
  extraImports?: string[];
  sessionDefs?: string[];
  stripUserMain?: boolean;
  epilogue: string;
}): AssembledProgram {
  const parsed = splitUserModule(opts.userSource);
  const pragmas = dedupeLines([...(opts.extraPragmas ?? []), ...parsed.pragmas]);
  const imports = dedupeLines([...parsed.imports, ...(opts.extraImports ?? [])]);

  const userBody = opts.stripUserMain
    ? renameUserMain(parsed.bodyLines)
    : parsed.bodyLines;

  const headerLines = [
    ...pragmas,
    'module Main where',
    ...imports,
  ];

  // Align userBody so lineOffset maps GHC lines directly back to original userSource lines
  const generatedBodyStartLine = headerLines.length; // 0-indexed index where body starts
  const lineOffset = generatedBodyStartLine - parsed.originalBodyStartLine;

  const pieces = [
    ...headerLines,
    ...userBody,
    '',
    ...(opts.sessionDefs && opts.sessionDefs.length > 0 ? opts.sessionDefs : []),
    '',
    opts.epilogue,
  ];

  return {
    code: pieces.join('\n'),
    lineOffset,
    maxUserLine: Math.max(1, parsed.totalUserLines),
  };
}

/**
 * Wrap a script that has its own `main` so that non-empty stdin is fed via
 * `System.IO.Temp` + `GHC.IO.Handle.hDuplicate` / `hDuplicateTo`.
 */
export function assembleRunMainWithStdin(
  userSource: string,
  stdinText: string,
): AssembledProgram {
  const parsed = splitUserModule(userSource);
  if (!stdinText) {
    const epilogue = parsed.hasMain
      ? ''
      : 'main :: IO ()\nmain = putStrLn "(Module compiled cleanly; no main defined.)"';
    return assembleProgram({
      userSource,
      stripUserMain: false,
      epilogue,
    });
  }

  const escaped = JSON.stringify(stdinText);
  const epilogue = parsed.hasMain
    ? [
        'main :: IO ()',
        'main = System.IO.Temp.withSystemTempFile "ihp-stdin.txt" $ \\_ h -> do',
        `  System.IO.hPutStr h ${escaped}`,
        '  System.IO.hFlush h',
        '  System.IO.hSeek h System.IO.AbsoluteSeek 0',
        '  oldStdin <- GHC.IO.Handle.hDuplicate System.IO.stdin',
        '  GHC.IO.Handle.hDuplicateTo h System.IO.stdin',
        '  _ihpUserMain `Control.Exception.finally` GHC.IO.Handle.hDuplicateTo oldStdin System.IO.stdin',
      ].join('\n')
    : 'main :: IO ()\nmain = putStrLn "(Module compiled cleanly; no main defined.)"';

  return assembleProgram({
    userSource,
    stripUserMain: parsed.hasMain,
    extraImports: [
      'import qualified System.IO',
      'import qualified System.IO.Temp',
      'import qualified GHC.IO.Handle',
      'import qualified Control.Exception',
    ],
    epilogue,
  });
}

function renameUserMain(lines: string[]): string[] {
  return lines.map((line) => {
    if (/^main\s*::/.test(line)) {
      return line.replace(/^main\b/, '_ihpUserMain');
    }
    if (/^main\s*=/.test(line)) {
      return line.replace(/^main\b/, '_ihpUserMain');
    }
    return line;
  });
}

function dedupeLines(lines: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const key = line.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

export interface GhciPreset {
  id: string;
  label: string;
  summary: string;
  suggestedCommand: string;
  code: string;
}

export const GHCI_PRESETS: GhciPreset[] = [
  {
    id: 'trees-folds',
    label: 'Trees / folds',
    summary: 'Custom RoseTree with Foldable & explicit catamorphism',
    suggestedCommand: 'foldMap (:[]) sampleTree',
    code: `module TreesDemo where

import Data.Foldable (toList)

data RoseTree a = Node a [RoseTree a]
  deriving (Eq, Show)

instance Functor RoseTree where
  fmap f (Node x cs) = Node (f x) (map (fmap f) cs)

instance Foldable RoseTree where
  foldMap f (Node x cs) = f x <> foldMap (foldMap f) cs

foldRose :: (a -> [b] -> b) -> RoseTree a -> b
foldRose f (Node x cs) = f x (map (foldRose f) cs)

height :: RoseTree a -> Int
height = foldRose (\\_ hs -> 1 + foldr max 0 hs)

sampleTree :: RoseTree Int
sampleTree = Node 1 [Node 2 [Node 4 [], Node 5 []], Node 3 []]

main :: IO ()
main = do
  putStrLn $ "Pre-order: " ++ show (toList sampleTree)
  putStrLn $ "Height:    " ++ show (height sampleTree)
`,
  },
  {
    id: 'map-set',
    label: 'Data.Map / Data.Set',
    summary: 'Frequency tables, unionWith, and graph reachability',
    suggestedCommand: 'invertIndex (Map.fromList [("a", Set.fromList [1,2]), ("b", Set.fromList [2,3])])',
    code: `module MapSetDemo where

import Data.Map (Map)
import qualified Data.Map as Map
import Data.Set (Set)
import qualified Data.Set as Set

wordFreq :: [String] -> Map String Int
wordFreq = Map.fromListWith (+) . map (, 1)

invertIndex :: (Ord k, Ord v) => Map k (Set v) -> Map v (Set k)
invertIndex = Map.foldrWithKey step Map.empty
  where
    step k vs acc =
      Set.foldr (\\v -> Map.insertWith Set.union v (Set.singleton k)) acc vs

main :: IO ()
main = do
  let freq = wordFreq ["fold", "map", "fold", "set", "map", "fold"]
  print freq
  print $ invertIndex (Map.fromList [("a", Set.fromList [1 :: Int, 2]), ("b", Set.fromList [2, 3])])
`,
  },
  {
    id: 'applicative-parser',
    label: 'Applicative parser sketch',
    summary: 'Minimal list-of-parses Parser with Functor, Applicative, Alternative',
    suggestedCommand: 'parse (sepBy1 nat (char \',\')) "10,20,30"',
    code: `module ParserSketch where

import Control.Applicative
import Data.Char (isDigit)

newtype Parser a = Parser { parse :: String -> [(a, String)] }

instance Functor Parser where
  fmap f (Parser p) = Parser (\\s -> [(f a, rest) | (a, rest) <- p s])

instance Applicative Parser where
  pure x = Parser (\\s -> [(x, s)])
  Parser pf <*> Parser pa =
    Parser (\\s -> [(f a, s2) | (f, s1) <- pf s, (a, s2) <- pa s1])

instance Alternative Parser where
  empty = Parser (const [])
  Parser p1 <|> Parser p2 = Parser (\\s -> p1 s ++ p2 s)

satisfy :: (Char -> Bool) -> Parser Char
satisfy predChar = Parser $ \\s -> case s of
  (c : cs) | predChar c -> [(c, cs)]
  _ -> []

char :: Char -> Parser Char
char c = satisfy (== c)

nat :: Parser Int
nat = read <$> some (satisfy isDigit)

sepBy1 :: Parser a -> Parser sep -> Parser [a]
sepBy1 p sep = (:) <$> p <*> many (sep *> p)

main :: IO ()
main = print $ parse (sepBy1 nat (char ',')) "12,34,56"
`,
  },
  {
    id: 'state-evaluator',
    label: 'Monadic / State evaluator',
    summary: 'Fresh-label tree numbering using Control.Monad.State',
    suggestedCommand: 'evalState (labelTree (Branch (Leaf \'a\') (Leaf \'b\'))) 0',
    code: `module StateDemo where

import Control.Monad.State

data BTree a = Leaf a | Branch (BTree a) (BTree a)
  deriving (Eq, Show)

fresh :: State Int Int
fresh = do
  n <- get
  put (n + 1)
  return n

labelTree :: BTree a -> State Int (BTree (Int, a))
labelTree (Leaf x)     = (\\n -> Leaf (n, x)) <$> fresh
labelTree (Branch l r) = Branch <$> labelTree l <*> labelTree r

main :: IO ()
main = do
  let t = Branch (Leaf "x") (Branch (Leaf "y") (Leaf "z"))
  print $ runState (labelTree t) 1
`,
  },
  {
    id: 'quickcheck-prop',
    label: 'QuickCheck property',
    summary: 'Verify list & Map laws directly on play.haskell.org',
    suggestedCommand: 'quickCheck prop_sortIdempotent',
    code: `module QuickCheckDemo where

import Data.List (sort)
import Test.QuickCheck

prop_sortIdempotent :: [Int] -> Bool
prop_sortIdempotent xs = sort (sort xs) == sort xs

prop_sortPreservesLength :: [Int] -> Bool
prop_sortPreservesLength xs = length (sort xs) == length xs

main :: IO ()
main = do
  quickCheck prop_sortIdempotent
  quickCheck prop_sortPreservesLength
`,
  },
];
