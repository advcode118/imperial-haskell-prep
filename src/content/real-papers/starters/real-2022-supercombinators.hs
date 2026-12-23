-- Starter code by Tony Field, Imperial College London, from
-- https://wp.doc.ic.ac.uk/ajf/haskell-tests/
-- 2022 January test: Supercombinators.
-- The author's files are merged here into one module.

module SC where

import Data.List
import Data.Maybe

------------------------------------------------------------------
-- Types.hs (given)
------------------------------------------------------------------

--
-- Note: A Fun expression can only appear in a Let binding, i.e.
-- there are no anonymous functions. For example,
--
--   App (Fun ["x"] (Var "x")) [Const 3]
-- 
-- is not well formed for the purposes of the exercise.
--

data Exp = Const Int | 
           Var Id | 
           Fun [Id] Exp |
           App Exp [Exp] |
           Let [Binding] Exp 
         deriving (Eq, Show)

type Id = String

type Binding = (Id, Exp)

type Supercombinator = Binding

---------------------------------------------------------
--
-- Some useful functions for debugging...
--

rep = replicate

putExp 
  = putStrLn . showE

showE :: Exp -> String
showE e
  = showE' e ""

showE' :: Exp -> String -> String
showE' (Const c) s 
  = s ++ show c
showE' (Var v) s 
  = s ++ v
showE' (App (Var "ite") [p, q, r]) s 
  = showE' p (s ++ "if ") ++ "\n" ++ rep n ' ' ++ "then\n" ++
    showE' q (rep (n + 2) ' ') ++ "\n" ++ rep n ' ' ++ "else\n" ++
    showE' r (rep (n + 2) ' ')
  where
    n = length s
showE' (Fun as e) s
  = showE' e (s ++ "Fun " ++ unwords as ++ " -> ")
showE' (App f es) s 
  = foldl g (showE' f (s ++ makeStr f "(") ++ makeStr f ")") es 
  where
    makeStr (Var _) _ = ""
    makeStr _ s = s
    g s e@(Const _) = showE' e (s ++ " ")
    g s e@(Var _) = showE' e (s ++ " ")
    g s e = showE' e (s ++ " (") ++ ")"
showE' (Let bs e) s 
  = s ++ "let\n" ++ intercalate "\n" (map g bs) ++
    "\n" ++ showE' e (rep n ' ' ++ "in ")
  where
    g (v, Fun as e) = showF as e (rep (n + 2) ' ' ++ v)
    g (v, d) = showD d (rep (n + 2) ' ' ++ v)
    showF as e s = showE' e (s ++ " " ++ unwords as ++ " = ")
    showD e s = showE' e (s ++ " = ")
    n = length s 

------------------------------------------------------------------
-- SC.hs (your work goes here)
------------------------------------------------------------------

---------------------------------------------------------

prims :: [Id]
prims
  = ["+", "-", "*", "<=", "ite"]

lookUp :: Id -> [(Id, a)] -> a
lookUp v env
  = fromMaybe (error ("lookUp failed with search key " ++ v))
              (lookup v env)

---------------------------------------------------------
-- Part I

isFun :: Exp -> Bool
isFun 
  = undefined

splitDefs :: [Binding] -> ([Binding], [Binding])
splitDefs 
  = undefined

topLevelFunctions :: Exp -> Int
topLevelFunctions 
  = undefined

---------------------------------------------------------
-- Part II

unionAll :: Eq a => [[a]] -> [a]
unionAll
  = undefined

freeVars :: Exp -> [Id]
freeVars 
  = undefined

---------------------------------------------------------
-- Part III

-- Given...
lambdaLift :: Exp -> Exp
lambdaLift e
  = lift (modifyFunctions (buildFVMap e) e)

buildFVMap :: Exp -> [(Id, [Id])]
buildFVMap 
  = undefined

modifyFunctions :: [(Id, [Id])] -> Exp -> Exp
-- Pre: The mapping table contains a binding for every function
-- named in the expression.
modifyFunctions 
  = undefined

-- The default definition here is id.
-- If you implement the above two functions but not this one
-- then lambdaLift above will remove all the free variables
-- in functions; it just won't do any lifting.
lift :: Exp -> Exp
lift 
  = id

-- You may wish to use this...
lift' :: Exp -> (Exp, [Supercombinator])
lift' 
  = undefined

------------------------------------------------------------------
-- Examples.hs (given)
------------------------------------------------------------------

-- Some useful predefined names...

f   = Var "f"
g   = Var "g"
h   = Var "h"
w   = Var "w"
x   = Var "x"
y   = Var "y"
z   = Var "z"

add = Var "+"
sub = Var "-"
mul = Var "*"
leq = Var "<="
ite = Var "ite"

-- A Num instance makes it easier to define test cases...

instance Num Exp where
  x + y = App (Var "+") [x, y]
  x - y = App (Var "-") [x, y]
  x * y = App (Var "*") [x, y]
  abs = undefined
  signum = undefined
  fromInteger = Const . fromInteger

-------------------------------------------------------------
-- Test expressions
-- eN' is the lambda-lifted version of eN

e1 = Let [("f", Fun ["x"] (Let [("g", Fun ["y"] (y + x))] g))]
         (App f [3, 8])

e1' = Let [("$f",Fun ["x"] (App (Var "$g") [Var "x"])),
           ("$g",Fun ["x","y"] (App (Var "+") [Var "y",Var "x"]))]
          (App (Var "$f") [Const 3,Const 8])

-- Version of e1 after calling modifyFunctions...
e1''
  = Let [("$f",Fun ["x"] (Let [("$g",Fun ["x","y"] (App (Var "+") [Var "y",Var "x"]))] 
                              (App (Var "$g") [Var "x"])))] 
        (App (Var "$f") [Const 3,Const 8])

e2 = Let [("succ", Fun ["x"] (x + 1))]
         (App (Var "succ") [5])

e2' = Let [("$succ",Fun ["x"] (App (Var "+") [Var "x",Const 1]))] 
          (App (Var "$succ") [Const 5])


e3 = Let [("f", Fun ["x"] (App ite [App leq [x, 1],
                                    1,
                                    x * App f [x - 1]]))]
         (App f [6])

e4 = Let [("x", 3),
          ("g", Fun ["y"] (y + x))]
          (App g [8])

e4' = Let [("$g", Fun ["x", "y"] (App (Var "+") [Var "y",Var "x"]))] 
          (Let [("x",Const 3)] 
               (App (App (Var "$g") [Var "x"]) [Const 8]))

e5 = Fun ["x", "y"] x

e6 = x 

e7 = App add [z]

e8 = Fun ["x"] (x + y - z)

e9 = Let [("g", Fun ["y"] (y + x))] (App g [1])

e10 = Let [("x", y), ("g", Fun ["y"] (y + x))] z

e11 = Let [("g", Fun ["y"] (y + x))] (App g [z])

e12 = Let [("f", g),
           ("g", Fun ["x"] (App h [2 * x])),
           ("h", Fun ["x", "y"] (x * y + 1))]
          (Var "f")

e12' = Let [("$g",Fun ["x"] (App (Var "$h") [App (Var "*") [Const 2,Var "x"]])),
            ("$h",Fun ["x","y"] (App (Var "+") [App (Var "*") [Var "x",Var "y"],Const 1]))] 
           (Let [("f",Var "$g")] (Var "f"))

e13 = Let [("f1", e12)] (App (Var "f1") [7])

e13' = Let [("$g",Fun ["x"] (App (Var "$h") [App (Var "*") [Const 2,Var "x"]])),
            ("$h",Fun ["x","y"] (App (Var "+") [App (Var "*") [Var "x",Var "y"],Const 1]))] 
           (Let [("f1",Let [("f",Var "$g")] (Var "f"))] 
                (App (Var "f1") [Const 7]))

e14 = Let [("x", 1)] e12

e14' = Let [("$g",Fun ["x"] (App (Var "$h") [App (Var "*") [Const 2,Var "x"]])),
            ("$h",Fun ["x","y"] (App (Var "+") [App (Var "*") [Var "x",Var "y"],Const 1]))] 
           (Let [("x",Const 1)] 
                (Let [("f",Var "$g")] (Var "f")))

e15 = App e12 [1]

e15' = Let [("$g",Fun ["x"] (App (Var "$h") [App (Var "*") [Const 2,Var "x"]])),
            ("$h",Fun ["x","y"] (App (Var "+") [App (Var "*") [Var "x",Var "y"],Const 1]))] 
           (App (Let [("f",Var "$g")] (Var "f")) [Const 1])

e16 = Let [("f1", Fun ["x"] (App e12 [x]))] 2

e16' = Let [("$f1",Fun ["x"] (App (Let [("f",Var "$g")] (Var "f")) [Var "x"])),
            ("$g",Fun ["x"] (App (Var "$h") [App (Var "*") [Const 2,Var "x"]])),
            ("$h",Fun ["x","y"] (App (Var "+") [App (Var "*") [Var "x",Var "y"],Const 1]))] 
           (Const 2)

e18 = Let [("y", 1), ("z", 1)]
          (Let [("f", Fun ["x"] (App ite [App leq [x, y],
                                          Var "y",
                                          App g [x]])),
                ("g", Fun ["x"] (x * App f [x - Var "z"]))]
               (App f [6]))

e18' = Let [("$f",Fun ["y","z","x"] 
                      (App (Var "ite") 
                           [App (Var "<=") [Var "x",Var "y"],
                            Var "y",
                            App (App (Var "$g") [Var "y",Var "z"]) [Var "x"]])),
            ("$g",Fun ["y","z","x"]
                      (App (Var "*") [Var "x",
                                      App (App (Var "$f") [Var "y",Var "z"]) 
                                          [App (Var "-") [Var "x",Var "z"]]]))] 
           (Let [("y",Const 1),("z",Const 1)] 
                (App (App (Var "$f") [Var "y",Var "z"]) [Const 6]))

e19 = Let [("y", 1)]
          (Let [("z", 1),
                ("f", Fun ["x"] (App ite [App leq [x, y],
                                          Var "y",
                                          App g [x]])),
                ("g", Fun ["x"] (x * App f [x - Var "z"]))]
               (App f [6]))

e19' = Let [("$f",Fun ["y","z","x"] 
                      (App (Var "ite") [App (Var "<=") [Var "x",Var "y"],
                                        Var "y",
                                        App (App (Var "$g") [Var "y",Var "z"]) 
                                            [Var "x"]])),(
             "$g",Fun ["y","z","x"] 
                      (App (Var "*") [Var "x",
                                      App (App (Var "$f") [Var "y",Var "z"]) 
                                          [App (Var "-") [Var "x",Var "z"]]]))] 
           (Let [("y",Const 1)] 
                (Let [("z",Const 1)] (App (App (Var "$f") [Var "y",Var "z"]) [Const 6])))

e20 = Let [("x", z),
           ("y", x),
           ("z", 1)] 
          y

e21 = Let [("z", 1)]
          (Let [("x", z),
                ("y", x)]
               y)
