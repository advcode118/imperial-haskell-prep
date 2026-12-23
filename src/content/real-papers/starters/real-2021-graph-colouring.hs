-- Starter code by Tony Field, Imperial College London, from
-- https://wp.doc.ic.ac.uk/ajf/haskell-tests/
-- 2021 January test: Graph Colouring and Register Allocation.
-- The author's files are merged here into one module.

module Alloc where

import Data.Maybe
import Data.List

------------------------------------------------------------------
-- Types.hs (given)
------------------------------------------------------------------

type Id = String

data Op = Add | Mul | Eq | GEq
        deriving (Eq, Show)

data Exp = Const Int | Var Id | Apply Op Exp Exp 
         deriving (Eq, Show)

data Statement = Assign Id Exp |
                 If Exp Block Block |
                 While Exp Block
               deriving (Eq, Show)

type Block = [Statement]

type Function = (Id, [Id], Block)


type Edge a = (a, a)

type Graph a = ([a], [Edge a])

type IG = Graph Id

type Colour = Int 

type Colouring a = [(a, Colour)]

type IdMap = [(Id, Id)]


type CFG = [((Id, [Id]), [Int])]

------------------------------------------------------------------------
-- Predefined functions...

lookUp :: (Eq a, Show a, Show b) => a -> [(a, b)] -> b
lookUp x t
  = fromMaybe (error ("LookUp failed\n  Search key = " ++ show x ++
                      "\n  Table = " ++ show t))
              (lookup x t)

sortGraph :: Ord a => Graph a -> Graph a
sortGraph (ns, es) 
  = (sort ns, sort (map order es))
  where
    order (n, n') = (min n n', max n n')

sortCFG :: CFG -> CFG
sortCFG cfg
  = [((d, sort u), sort ss) | ((d, u), ss) <- cfg]

opNames
  = [(Add, "+"), (Mul, "*"), (Eq, "=="), (GEq, ">=")]

precTable
  = [(Add, 1), (Mul, 2), (Eq, 0), (GEq, 0)]

prec op
  = lookUp op precTable

showArgs []
  = ""
showArgs as
  = foldr1 (\a s -> a ++ (", " ++ s)) as

showExp :: Int -> Exp -> String
showExp _ (Const n)
  = show n
showExp _ (Var id)
  = id
showExp n (Apply op' e e')
  | n > n'    = "(" ++ s ++ ")"
  | otherwise = s
  where
    n' = prec op'
    s = showExp n' e ++ " " ++ fromJust (lookup op' opNames ) ++ " " ++
        showExp n' e'

showLine :: String -> Maybe Int -> Int -> IO ()
showLine s n k
  =  putStrLn (label ++ replicate (k + 3 - length label) ' ' ++ s)
  where label = case n of
          Just n -> show n ++ ": "
          Nothing -> ""

showBlock' b n offset
  = showBlock'' b n offset
  where
    showBlock'' :: Block -> Int -> Int -> IO Int
    showBlock'' [] n k
      = return n
    showBlock'' (s : b) n k
      = do n'  <- showStatement s n k
           n'' <- showBlock'' b n' k
           return n''
    showStatement (Assign id e) n k
      = do showLine (id ++ " = " ++ showExp 0 e ++ ";") (Just n) k
           return (n + 1)
    showStatement (If p q []) n k
      = do showLine ("if " ++ "(" ++ showExp 0 p ++ ") {") (Just n) k
           n' <- showBlock'' q (n + 1) (k + 2)
           showLine "}" Nothing k
           return n'
    showStatement (If p q r) n k
      = do showLine ("if " ++ "(" ++ showExp 0 p ++ ") {") (Just n) k
           n'  <- showBlock'' q (n + 1) (k + 2)
           showLine "} else {" Nothing k
           n'' <- showBlock'' r n' (k + 2)
           showLine "}" Nothing k
           return n''
    showStatement (While p b) n k
      = do showLine ("while " ++ showExp 9 p ++ " {") (Just n) k
           n' <- showBlock'' b (n + 1) (k + 2)
           showLine "}" Nothing k
           return n'

showFun :: Function -> IO()
showFun (name, args, body)
  = do putStrLn ("   fun " ++ name ++ "(" ++ showArgs args ++ ") {")
       n <- showBlock' body 0 2
       showLine "}" Nothing 0

showBlock ::  Block -> IO()
showBlock b
  = do n <- showBlock' b 0 0
       return ()

------------------------------------------------------------------
-- Alloc.hs (your work goes here)
------------------------------------------------------------------

------------------------------------------------------
--
-- Part I
--
count :: Eq a => a -> [a] -> Int
count 
  = undefined

degrees :: Eq a => Graph a -> [(a, Int)]
degrees 
  = undefined

neighbours :: Eq a => a -> Graph a -> [a]
neighbours 
  = undefined

removeNode :: Eq a => a -> Graph a -> Graph a
removeNode 
  = undefined

------------------------------------------------------
--
-- Part II
--
colourGraph :: (Ord a, Show a) => Int -> Graph a -> Colouring a
colourGraph 
  = undefined

------------------------------------------------------
--
-- Part III
--
buildIdMap :: Colouring Id -> IdMap
buildIdMap 
  = undefined

buildArgAssignments :: [Id] -> IdMap -> [Statement]
buildArgAssignments 
  = undefined

renameExp :: Exp -> IdMap -> Exp
-- Pre: A precondition is that every variable referenced in 
-- the expression is in the idMap. 
renameExp 
  = undefined

renameBlock :: Block -> IdMap -> Block
-- Pre: A precondition is that every variable referenced in 
-- the block is in the idMap. 
renameBlock 
  = undefined

renameFun :: Function -> IdMap -> Function
renameFun (f, as, b) idMap
  = (f, as, buildArgAssignments as idMap ++ renameBlock b idMap)

-----------------------------------------------------
--
-- Part IV
--
buildIG :: [[Id]] -> IG
buildIG 
  = undefined

-----------------------------------------------------
--
-- Part V
--
liveVars :: CFG -> [[Id]]
liveVars 
  = undefined

buildCFG :: Function -> CFG
buildCFG 
  = undefined

------------------------------------------------------------------
-- Examples.hs (given)
------------------------------------------------------------------

------------------------------------------------------------------
-- Example graphs from the spec...

fig1Left :: Graph Int
fig1Left 
  = ([1,2,3,4],[(1,2),(1,3),(2,4),(3,4)])

fig1Middle:: Graph Int
fig1Middle 
  = ([1,2,3,4],[(1,2),(1,3),(1,4),(2,4),(3,4)])

------------------------------------------------------------------
-- Example expressions...

e1, e2 :: Exp
e1 
  = Apply Add (Var "a") (Var "b")
e2
  = Apply Mul (Apply Add (Var "x") (Const 2)) (Var "y")

------------------------------------------------------------------
-- Example Id map...

idMap1 :: IdMap
idMap1
  = [("a", "a"),("b", "R1"),("y","R1"),("x","R6")]

------------------------------------------------------------------
-- Example functions and associated structures from the spec...

-- Factorial...
fact :: Function
fact
  = ("fact",
     ["n"],
     [If (Apply Eq (Var "n") (Const 0))
         [Assign "return" (Const 1)]
         [Assign "prod" (Const 1),
          Assign "i" (Var "n"),
          While (Apply GEq (Var "i") (Const 1))
                [Assign "prod" (Apply Mul (Var "prod") (Var "i")),
                 Assign "i" (Apply Add (Var "i") (Const (-1)))
                ],
          Assign "return" (Var "prod")
         ]
     ]
    )

factB :: Block
factB 
  = let (_, _, b) = fact in b

factIG :: IG
factIG
  = (["i","n","prod"],[("i","prod"),("n","prod")])

-- Assumes two registers, [1,2]...
factColouring :: Colouring Id
factColouring
  = [("i",2),("n",2),("prod",1)] 

factIdMap :: IdMap
factIdMap
  = [("return","return"),("i","R2"),("n","R2"),("prod","R1")] 

-- Assuming two registers, [1,2]...
factTransformed :: Function
factTransformed
  = ("fact",["n"],
     [Assign "R2" (Var "n"),
      If (Apply Eq (Var "R2") (Const 0))
         [Assign "return" (Const 1)] 
         [Assign "R1" (Const 1),
          While (Apply GEq (Var "R2") (Const 1)) 
                [Assign "R1" (Apply Mul (Var "R1") (Var "R2")),
                 Assign "R2" (Apply Add (Var "R2") (Const (-1)))
                ],
          Assign "return" (Var "R1")
         ]
     ])

factLiveVars :: [[Id]]
factLiveVars
  = [["n"],[],["n"],["n","prod"],["i","prod"],["i","prod"],
     ["i","prod"],["prod"]]

factCFG :: CFG
factCFG
  = [(("_",["n"]),[1,2]),
     (("return",[]),[]),
     (("prod",[]),[3]),
     (("i",["n"]),[4]),
     (("_",["i"]),[5,7]),
     (("prod",["i","prod"]),[6]),
     (("i",["i"]),[4]),
     (("return",["prod"]),[])]

-- Figure 3
fig3
  = ("f", ["a", "n"],
     [Assign "b" (Const 0),
      While (Apply GEq (Var "n") (Const 1))
            [Assign "c" (Apply Add (Var "a") (Var "b")),
             Assign "d" (Apply Add (Var "c") (Var "b")),
             If (Apply GEq (Var "d") (Const 20))
                [Assign "b" (Apply Add (Var "c") (Var "d")),
                 Assign "d" (Apply Add (Var "d") (Const 1))
                ]
                [],
             Assign "a" (Apply Mul (Var "c") (Var "d")),
             Assign "n" (Apply Add (Var "n") (Const (-1)))
            ],
      Assign "return" (Var "d")
     ])

fig3B :: Block
fig3B
  = let (_, _, b) = fig3 in b

fig3IG
  = (["a","b","c","d","n"],
     [("a","b"),("a","d"),("a","n"),
      ("b","c"),("b","d"),("b","n"),
      ("c","d"),("c","n"),
      ("d","n")])

-- Assuming three registers, [1,2,3]...
fig3Colouring :: Colouring Id
fig3Colouring
  = [("a",3),("b",0),("c",3),("d",2),("n",1)]

fig3IdMap :: IdMap
fig3IdMap
  = [("return","return"),("a","R3"),("b","b"),("c","R3"),("d","R2"),("n","R1")]

fig3Transformed :: Function
fig3Transformed
  = ("f",["a","n"],
     [Assign "R3" (Var "a"),
      Assign "R1" (Var "n"),
      Assign "b" (Const 0),
      While (Apply GEq (Var "R1") (Const 1)) 
            [Assign "R3" (Apply Add (Var "R3") (Var "b")),
             Assign "R2" (Apply Add (Var "R3") (Var "b")),
             If (Apply GEq (Var "R2") (Const 20)) 
                [Assign "b" (Apply Add (Var "R3") (Var "R2")),
                 Assign "R2" (Apply Add (Var "R2") (Const 1))
                ] 
                [],
             Assign "R3" (Apply Mul (Var "R3") (Var "R2")),
             Assign "R1" (Apply Add (Var "R1") (Const (-1)))
            ],
      Assign "return" (Var "R2")
      ]
     )

fig3LiveVars :: [[Id]]
fig3LiveVars
  = [["a","d","n"],["a","b","d","n"],["a","b","n"],["b","c","n"],
     ["b","c","d","n"],["c","d","n"],["b","c","d","n"],
     ["b","c","d","n"],["a","b","d","n"],["d"]]

fig3CFG :: CFG
fig3CFG
  = [(("b",[]),[1]),
     (("_",["n"]),[2,9]),
     (("c",["a","b"]),[3]),
     (("d",["b","c"]),[4]),
     (("_",["d"]),[5,7]),
     (("b",["c","d"]),[6]),
     (("d",["d"]),[7]),
     (("a",["c","d"]),[8]),
     (("n",["n"]),[1]),
     (("return",["d"]),[])]
