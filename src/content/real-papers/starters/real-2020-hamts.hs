-- Starter code by Tony Field, Imperial College London, from
-- https://wp.doc.ic.ac.uk/ajf/haskell-tests/
-- 2020 January test: Hash Array Mapped Tries.
-- The author's files are merged here into one module.

module Tries where

import Data.Bits
import Data.List hiding (insert)

------------------------------------------------------------------
-- Types.hs (given)
------------------------------------------------------------------

type BitVector = Int

data Trie = Leaf [Int] | Node BitVector [SubNode]
          deriving (Eq, Show)

data SubNode = Term Int | SubTrie Trie
             deriving (Eq, Show)

type Hash = Int

type HashFun = Int -> Hash

empty :: Trie 
empty
  = Node 0 []

-----------------------------------------------------------------
-- Show function for trees

-- Only needed for displaying bit vectors...
maxDegree :: Int
maxDegree
  = 16

showBitVector :: Int -> Int -> String
showBitVector bv 0
  = ""
showBitVector bv n
  = showBitVector (bv `div` 2) (n - 1) ++ show (bv `mod` 2)

showT :: Trie -> IO ()
showT t
  = showT' t 0

showT' :: Trie -> Int -> IO ()
showT' (Leaf vs) indent
  = do
      putStr (replicate indent ' ')
      putStrLn ("  " ++ show vs)
showT' (Node bv ts) indent
  = do
      putStrLn (replicate indent ' ' ++ showBitVector bv maxDegree)
      mapM_ (flip showT'' (indent + 2)) ts

showT'' (Term v) indent
  = putStrLn (replicate indent ' ' ++ "<" ++ show v ++ ">")
showT'' (SubTrie t) indent
  = showT' t indent

------------------------------------------------------------------
-- template.hs (your work goes here)
------------------------------------------------------------------

--------------------------------------------------------------------
-- Part I

-- Use this if you're counting the number of 1s in every
-- four-bit block...
bitTable :: [Int]
bitTable
  = [0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4]

countOnes :: Int -> Int
countOnes
  = undefined

countOnesFrom :: Int -> Int -> Int
countOnesFrom
  = undefined

getIndex :: Int -> Int -> Int -> Int
getIndex
  = undefined

-- Pre: the index is less than the length of the list
replace :: Int -> [a] -> a -> [a]
replace
  = undefined

-- Pre: the index is less than or equal to the length of the list
insertAt :: Int -> a -> [a] -> [a]
insertAt
  = undefined

--------------------------------------------------------------------
-- Part II

sumTrie :: (Int -> Int) -> ([Int] -> Int) -> Trie -> Int
sumTrie
  = undefined

{-
--
-- If you get the sumTrie function above working you can uncomment
-- these three functions; they may be useful in testing.
--
trieSize :: Trie -> Int
trieSize t
  = sumTrie (const 1) length t

binCount :: Trie -> Int
binCount t
  = sumTrie (const 1) (const 1) t

meanBinSize :: Trie -> Double
meanBinSize t
  = fromIntegral (trieSize t) / fromIntegral (binCount t)
-}

member :: Int -> Hash -> Trie -> Int -> Bool
member
  = undefined

--------------------------------------------------------------------
-- Part III

insert :: HashFun -> Int -> Int -> Int -> Trie -> Trie
insert
  = undefined

buildTrie :: HashFun -> Int -> Int -> [Int] -> Trie
buildTrie
  = undefined

------------------------------------------------------------------
-- HashFunctions.hs (given)
------------------------------------------------------------------

hash :: HashFun
hash x
  = op x'' 
  where
    op x = xor (shiftR x 16) x
    x'  = op x * 73244475
    x'' = op x' * 73244475

------------------------------------------------------------------
-- Examples.hs (given)
------------------------------------------------------------------

--
-- Figure 2 (left)
--
figure :: Trie
figure
  = Node 16960 [Term 1830,
                SubTrie (Node 8208 [Term 73,
                                    SubTrie (Leaf [729,2521])]),
                Term 206]

--
-- Figure 2 (right)
--
figureHashed :: Trie
figureHashed
  = Node 16481 [Term 2521,
                Term 206,
                Term 729,
                SubTrie (Node 48 [Term 73,
                                  Term 1830])]

--
-- Test tries for insert from the spec
--
insT1, insT2, insT3, insT4 :: Trie
insT1
  = Node 512 [Term 2521]
insT2
  = Node 576 [Term 1830,
              Term 2521]
insT3
  = Node 576 [Term 1830,
              SubTrie (Node 8192 [SubTrie (Leaf [729,2521])])]

insT4
  = Node 97 [Term 2521,
             Term 206,
             Term 729]

--
-- Test tries for build from the spec
--
buildT1, buildT2 :: Trie
buildT1
  = Node 14 [Term 1,
             Term 2,
             Term 3]
buildT2
  = Node 1 [SubTrie (Node 1 [SubTrie (Leaf [256,512,768,
                                            1024,1280])])]
