-- Starter code by Tony Field, Imperial College London, from
-- https://wp.doc.ic.ac.uk/ajf/haskell-tests/
-- 2023 January test: Cryptic Clue Solving.
-- The author's files are merged here into one module.
-- The thesaurus is a SUBSET (117 of 2151 entries):
-- see "WordData.hs" below.

module Solver where

import Data.List
import Data.Char
import qualified Data.Map as Map
import Data.Maybe

------------------------------------------------------------------
-- Types.hs (given)
------------------------------------------------------------------

type Clue = (String, Int)

type Definition = [String]

type Indicator = [String]

type Link = [String]

data ParseTree = Synonym String |
                 Anagram Indicator String |
                 Reversal Indicator ParseTree |
                 Insertion Indicator ParseTree ParseTree |
                 Charade Indicator ParseTree ParseTree |
                 HiddenWord Indicator String
               deriving (Eq, Ord, Show)

type Parse = (Definition, Link, ParseTree)

type Solution = (Clue, Parse, String)

showParses :: [Parse] -> IO ()
showParses
  = mapM_ showP

showP :: Parse -> IO ()
showP (def, link, tree)
  = do 
      putStrLn ("DEF: " ++ unwords def)
      do if null link
         then return ()
         else putStrLn ("LINK: " ++ unwords link)
      putStr ("TREE: ")
      showT tree

showSolutions :: [Solution] -> IO ()
showSolutions sols
  = do mapM_ showS sols
       putStrLn "----"
  where
    showS ((c, n), p, s)
      = do 
          putStrLn ("\nCLUE: " ++ c ++ " (" ++ show n ++ ")")
          putStrLn ("Solution: " ++ s)
          showP p

showT :: ParseTree -> IO ()
showT t
  = do showT' t
       putStrLn ""
  where
    showT' (Synonym s)
      = putStr ("SYN " ++ s)
    showT' (Anagram ind s)
      = putStr ("ANAG[" ++ unwords ind ++ "] " ++ s)
    showT' (Reversal ind t)
      = do putStr ("REV[" ++ unwords ind ++ "] (")
           showT' t
           putStr ")"
    showT' (Insertion ind t t')
      = do putStr ("INS[" ++ unwords ind ++ "] (")
           showT' t
           putStr ") ("
           showT' t'
           putStr ")"
    showT' (Charade ind t t')
      = do showT' t
           putStr (" +" ++ if null ind then " " else "[" ++ unwords ind ++ "] ")
           showT' t'
    showT' (HiddenWord ind s)
      = do putStr ("HW[" ++ unwords ind ++ "] " ++ s)

------------------------------------------------------------------
-- Solver.hs (your work goes here)
------------------------------------------------------------------

------------------------------------------------------
-- Part I

punctuation :: String
punctuation 
  = "';.,-!?"

cleanUp :: String -> String
cleanUp 
  = undefined

split2 :: [a] -> [([a], [a])]
split2 
  = undefined

split3 :: [a] -> [([a], [a], [a])]
split3
  = undefined

uninsert :: [a] -> [([a], [a])]
uninsert
  = undefined

{- Uncomment these functions when you have defined the above.
split2M :: [a] -> [([a], [a])]
split2M xs
  = sxs ++ [(y, x) | (x, y) <- sxs] 
  where
    sxs = split2 xs

split3M :: [a] -> [([a], [a], [a])]
split3M xs
  = sxs ++ [(z, y, x) | (x, y, z) <- sxs]
  where
    sxs = split3 xs
-}

------------------------------------------------------
-- Part II

matches :: String -> ParseTree -> Bool
matches
  = undefined

evaluate :: Parse -> Int -> [String]
evaluate 
  = undefined

------------------------------------------------------
-- Part III

-- Given...
parseWordplay :: [String] -> [ParseTree]
parseWordplay ws
  = concat [parseSynonym ws,
            parseAnagram ws,
            parseReversal ws,
            parseInsertion ws,
            parseCharade ws]
    
parseSynonym :: [String] -> [ParseTree]
parseSynonym 
  = const []

parseAnagram :: [String] -> [ParseTree]
parseAnagram
  = const []

parseReversal :: [String] -> [ParseTree]
parseReversal
  = const []

parseInsertion :: [String] -> [ParseTree]
parseInsertion
  = const []

parseCharade :: [String] -> [ParseTree]
parseCharade 
  = const []

-- Given...
parseClue :: Clue -> [Parse]
parseClue clue@(s, n)
  = parseClueText (words (cleanUp s))

parseClueText :: [String] -> [Parse]
parseClueText
  = undefined

solve :: Clue -> [Solution]
solve 
  = undefined


------------------------------------------------------
-- Some additional test functions

-- Returns the solution(s) to the first k clues.
-- The nub removes duplicate solutions arising from the
-- charade parsing rule.
solveAll :: Int -> [[String]]
solveAll k
  = map (nub . map getSol . solve . (clues !!)) [0..k-1]

getSol :: Solution -> String
getSol (_, _, sol) = sol

showAll
  = mapM_ (showSolutions . solve . (clues !!)) [0..23]

------------------------------------------------------------------
-- Clues.hs (given)
------------------------------------------------------------------

clues :: [Clue]
clues
  
  -- Double definitions (synonyms)...
  = [-- concern/problem [double definition]
     ("Business worry",7), 
  
  -- Anagrams...
     -- rotates [anag of TOASTER]
     ("New toaster revolves",7), 
     -- redshank [anag of HENSDARK]
     ("Hen's dark - unusual bird",8), 
     -- master [anag of STREAM]
     ("Perfect meandering stream",6), 
   
  -- Reversals...
     -- edam [reversal of MADE]
     ("Cheese made from east to west",4), 
     -- repaid [reversal of DIAPER]
     ("Recompensed for returning nappy", 6), 
 
  -- Envelope insertions (i.e. of the form X around Y)...
     -- amnesty [AMY around IN]
     ("Pardon girl ringing home",7), 
     -- remainder [REMINDER around A]
     ("Hint about a rest",9), 
     -- sustain [STAIN around US]
     ("Spot inhabited by American bear",7), 

  -- Standard insertion (i.e. of the form X within Y)...
     -- loire [I in LORE, i.e. a regular insertion]
     ("River, one featured in superstitions",5),

  -- Unindicated charades...
     -- cabin [CAB + IN]
     ("Taxi home from hut",5), 
   
  -- Indicated charades...
     -- snappy [S +[needing] NAPPY]
     ("Irritable, son needing diaper",6), 
 
  -- Compositions of the above...
     -- fremantle [FRET around MAN +[on} LE]
     ("Worry about chap on the French port",9), 
     -- nasty [(A + ST) in NY]
     ("A street in New York that's filthy",5), 
     -- rotate [reversal of OR +[by] TATE]
     ("Turn or turning by gallery",6),
     -- inapt [IN + anagram of TAP]
     ("Unsuitable at home, ornate tap",5), 
     -- kensington [SING in KENT + ON]
     ("Carol, in county, working for palace",10), 
     -- defiant [reversal of FED + I + ANT]
     ("Fed up, one worker becomes uncooperative",7),
     -- speed [reversal of DEEP + S]
     ("Race about deep South",5),
   
  -- Hidden words...
     -- "ling" [gilLINGham]
     ("Fish from Gillingham", 4),
     -- edward [fittED WARDrobe]
     ("Boy hiding in fitted wardrobe",6), 
     -- hera [motHER Anyway]
     ("Goddess? Some mother, anyway",4), 
     -- large [molecuLAR GEnetics]
     ("Big in molecular genetics",5),
     -- tofu [vaT OF Unpleasant]
     ("Found in vat of unpleasant curd", 4)]

------------------------------------------------------------------
-- Examples.hs (given)
------------------------------------------------------------------

-- Parses whose parse trees correspond to Figure 1
figParses :: [Parse]
figParses
  = [(["new"],[],Reversal ["revolves"] (Synonym "toaster")),
     (["new"],[],Charade [] (Synonym "toaster") (Synonym "revolves")),
     (["revolves"],[],Anagram ["new"] "toaster"),
     (["revolves"],[],Charade [] (Synonym "new") (Synonym "toaster"))]

-- The 'correct' parse trees and parses for the first 19 clues.
trees :: [ParseTree]
trees
  = [Synonym "worry",
     Anagram ["new"] "toaster",
     Anagram ["unusual"] "hensdark",
     Anagram ["meandering"] "stream",
     Reversal ["from","east","to","west"] (Synonym "made"),
     Reversal ["returning"] (Synonym "nappy"),
     Insertion ["ringing"] (Synonym "home") (Synonym "girl"),
     Insertion ["about"] (Synonym "a") (Synonym "hint"),
     Insertion ["inhabited","by"] (Synonym "american") (Synonym "spot"),
     Insertion ["featured","in"] (Synonym "one") (Synonym "superstitions"),
     Charade [] (Synonym "taxi") (Synonym "home"),
     Charade ["needing"] (Synonym "son") (Synonym "diaper"),
     Charade ["on"] (Insertion ["about"] (Synonym "chap") (Synonym "worry")) 
                    (Synonym "the french"),
     Insertion ["in"] (Charade [] (Synonym "a") (Synonym "street")) 
                      (Synonym "new york"),
     Charade ["by"] (Reversal ["turning"] (Synonym "or")) (Synonym "gallery"),
     Charade [] (Synonym "at home") (Anagram ["ornate"] "tap"),
     Insertion ["in"] (Synonym "carol") (Charade [] (Synonym "county") 
                      (Synonym "working")),
     Charade [] (Reversal ["up"] (Synonym "fed")) 
                (Charade [] (Synonym "one") (Synonym "worker")),
     Reversal ["about"] (Charade [] (Synonym "deep") (Synonym "south"))]

parses :: [Parse]
parses
  = zipWith (\(def, link) t -> (def, link, t))
            [(["business"], []),
             (["revolves"], []),
             (["bird"], []),
             (["perfect"], []),
             (["cheese"], []),
             (["recompensed"], ["for"]),
             (["pardon"], []),
             (["rest"], []),
             (["bear"], []),
             (["river"], []),
             (["hut"], ["from"]),
             (["irritable"], []),
             (["port"], []),
             (["filthy"], ["thats"]),
             (["turn"], []),
             (["unsuitable"], []),
             (["palace"], ["for"]),
             (["uncooperative"], ["becomes"]),
             (["race"], [])]
            trees

enumerations :: [Int]
enumerations  
  = [7,7,8,6,4,6,7,9,7,5,5,6,9,5,6,5,10,7,5,6,4,5,4]

-- For the first 19 clues the first element should match 
-- the corresponding tree in trees above; the second should not.
-- The rest are used to test Part IV.
strings :: [(String, String)]
strings
  = [("concern","mystery"),
     ("rotates","serator"),
     ("redshank","redstart"),
     ("master","matter"),
     ("edam","mead"),
     ("repaid","repair"),
     ("amnesty","portent"),
     ("remainder","sacrament"),
     ("sustain","extorts"),
     ("loire","stour"),
     ("cabin","manic"),
     ("snappy","strain"),
     ("fremantle","fantastic"),
     ("nasty","conch"),
     ("rotate","traits"),
     ("inapt","mound"),
     ("kensington","acceptance"),
     ("defiant","spender"),
     ("speed","peeds"),
     ("ling","parr"),
     ("edward","robert"),
     ("hera","thor"),
     ("large","small"),
     ("tofu","lard")]

------------------------------------------------------------------
-- WordData.hs (given)
------------------------------------------------------------------

 
synonyms :: String -> [String]
synonyms s
  = lookUp s thesaurus 
  where
    lookUp x t
      = fromMaybe [] (Map.lookup x t)

-- CHANGED: the original reads the full 736 KB thesaurus.txt from disk. The
-- playground has no such file, so this uses the subset at the end of the module.
-- To use the full file in your own GHCi, download
-- https://www.doc.ic.ac.uk/~ajf/haskelltests/cluesolving/thesaurus.txt
-- into the folder you start GHCi from, add "import System.IO.Unsafe" at the top,
-- and replace the definition below with:
--   thesaurus = unsafePerformIO $
--     fmap (Map.fromList . map read . lines) (readFile "thesaurus.txt")
thesaurus :: Map.Map String [String]
thesaurus
  = Map.fromList thesaurusSubset

------------------------------------------

linkWords
  = ["","and","and","became","becomes","for","from","getting","give",
     "gives","got from","in","is","made by","makes","of","or",
     "provides","providing","show","that is","thats","to","to get",
     "to give","to make a","with"]

anagramIndicators
  = ["abandoned","abnormal","abnormally","about","absurd","abused",
     "abysmal","accident","adapt","adapted","adjusted","adrift",
     "affected","afresh","agitated","altered","alternative","amend",
     "amended","amendment","animated","anomalous","another","anyhow",
     "arrange","arrangement","arrangement of","assembled","assorted",
     "astray","at random","at sea","atrocious","awful","awkward","bad",
     "battered","batty","beaten","beaten up","berserk","bespoke",
     "bizarre","blend","boiled","brewed","broadcast","broken","changed",
     "changing","chaotic","choppy","churn","cocktail","compose",
     "composition","concoction","confused","contorted","contrived",
     "conversion","convert","converted","converts","convoluted","cooked",
     "corrupt","crazy","damaged","dancing","delirious","demented",
     "deranged","destroyed","destruction","devastated","developed",
     "deviant","devious","different","disarray","disfigured","dishevelled",
     "disorderly","disorganized","disorientated","dispersed","distorted",
     "distraught","distressed","disturbance","disturbed","dizzy","doctor",
     "doddery","dodgy","dreadful","dressed","drunk","errant","erratic",
     "erroneous","evolution","excited","exotic","extraordinary",
     "fabricated","fancy","flustered","frantic","frenzied","frenzy","fresh",
     "freshly","frightfully","funny","garbled","haphazard","harassed",
     "hectic","horribly","horrid","horrific","in a mess","in disarray",
     "in disguise","in error","in ruins","incorrect","inebriated","injured",
     "insanely","irritated","juggle","jumble","jumbled","ludicrous","lunatic",
     "mad","madness","malformed","maltreated","mangle","manic","manipulate",
     "manufacturing","mash","mashed","maul","mayhem","meandering","mess",
     "misbehaves","misbehaving","miserable","misshapen","mix","mixed",
     "mixed up","mixture","modification","muddled","mutation","mutilation",
     "nastily","naughty","new","novel","odd","organization","organized",
     "ornate","outlandish","outrageous","peculiar","perverse","perversion",
     "pervert","pickle","plastered","preparation","processed","pulverize",
     "randomly","rearranged","reassembled","rebuilt","recast","reconfigured",
     "reconstructed","reconstruction","recreated","rectified","recycled",
     "redeveloped","redistributed","reeling","refashioned","refined",
     "reformed","refurbished","regenerated","rehash","rejig","remade",
     "remodel","renovated","reorder","reshaped","reshuffle","revamp",
     "reviewed","revision","revolting","revolutionary","rework","rewritten",
     "ridiculous","riotously","rocky","rotten","ruin","ruination",
     "run wild","sadly","scramble","shaken","shambles","shattered","shot",
     "shuffled","sick","silly","slapdash","slaughtered","smash","smashed",
     "smashing","snarling","somehow","somewhat","sort","sort of","special",
     "spoilt","spurious","stew","strangely","swimming","swirling","tailor",
     "tainted","tormented","tortuous","tortured","transformed","translated",
     "translation","transposed","trashed","treated","treatment","tricky",
     "tumbling","turbulent","tweaked","twisted","unkempt","unruly",
     "unsettled","unstable","unusual","upheaval","vandalized","variation",
     "variety","vary","violently","volatile","warped","wayward","weird",
     "whisk","wild","winding","wrecked","writhing","wrong","zany"]

reversalIndicators
  = ["about","after recovery","back","backed","backward","backwards",
     "flipped","flipping","from east to west","returned","returning",
     "returns","reversed","revolves","springs back","to return",
     "turn","turned","turning","turns","up","upending"]

insertionIndicators
  = ["admitted to","amidst","amidst","amongst","amongst",
     "between","carried in by","entered","entering","enters",
     "featured in","filled","filling","fills","hidden in","in",
     "included in","inherent in","inside","inside","internal to",
     "intrinsic to","involved in","occupied","occupies","occupying",
     "penetrated","penetrates","penetrating","pierced","pierces",
     "piercing","put in","put in","put inside","put into",
     "ringed by","taken in by","tucked into","wearing","within"]

envelopeIndicators
  = ["about","about","accommodated","accommodates","accommodating",
     "admits","admitted","admitting","around","boxed","boxes",
     "boxing","bracketed","bracketing","brackets","buried","buries",
     "burying","carried","carries","carrying","catches","catching",
     "caught","circled","circles","circling","clutched","clutches",
     "clutching","consumed","consumes","consuming","contained",
     "containing","contains","crossing","embraced","embraces",
     "embracing","encased","encases","encasing","encircled",
     "encircles","encircling","enveloped","envelopes","enveloping",
     "flanked","flanking","flanks","going about","grasped","grasping",
     "grasps","harboured","harbouring","harbours","held","hid",
     "hides","hiding","holding","holding","holds","housed","houses",
     "housing","included","includes","including","inhabited by",
     "inhaled","inhales","inhaling","internalised","internalises",
     "internalising","outside","packed","packing","packs","receives",
     "restrained","restraining","restrains","ringed","ringing",
     "ringing","rings","sheltered","sheltering","shelters","surrounded",
     "surrounding","surrounds","swallowed","swallowing","swallows",
     "takes","takes in","taking in","took in","without","wrapped",
     "wrapping","wraps"]

beforeIndicators
  = ["","above","and","before","beside","by","given","has","having",
     "needing","next to","on","over","takes","to","with"]

afterIndicators
  = ["after","behind","follows","following","opposite"]

hiddenWordIndicators
  = ["amid","caught in","during","dwelling in","found in","from",
     "furnishing","hidden in","hiding in","in","inside","protecting",
     "some","within","witholding","witholds"]

------------------------------------------
-- SUBSET of thesaurus.txt: 117 of its 2151 entries, one per line, with all their
-- synonyms. It has every entry that any fragment of the 24 clues in "Clues.hs" can
-- look up, plus the words used in the specification's examples, so those give the
-- same results as the full file. For a word that is missing, synonyms returns [].
-- (It is one string because a long list of pairs is too slow to compile on the
-- playground.)
thesaurusSubset :: [(String, [String])]
thesaurusSubset
  = map entry (lines subsetText)
  where
    entry l = let (w, syns) = break (== ':') l in (w, commas (drop 2 syns))
    commas t = case break (== ',') t of
      (w, [])       -> [w]
      (w, _ : rest) -> w : commas (drop 1 rest)

subsetText :: String
subsetText
  = "\
    \a: a, any, certain, letter, one, some\n\
    \about: about, again, against, almost, around, back, close, generally, hard, most, much, near, of, on, random, re, ready, regarding, round, say, some, through, throughout, upon, with\n\
    \after: after, back, behind, below, beyond, by, following, for, from, last, later, next, outside, past, per, since, then, without\n\
    \american: american, us\n\
    \and: abstract, also, and, appropriate, bag, palm, plus, take\n\
    \anyway: anyway, case, event, ever, however, once, rate, same\n\
    \apricot: apricot, being, color, food, fruit, matter, object, orange, pink, plant, property, tree, unit, whole\n\
    \around: about, again, almost, around, back, by, close, existing, follow, hard, living, march, near, over, random, round, through, throughout, via\n\
    \at: among, amount, at, by, in, inside, near, on, unit, with\n\
    \at home: at home, ball, commission, committee, council, dance, date, diet, easy, forum, friendly, group, home, in, meet, meeting, panel, party, session, social\n\
    \back: about, accept, act, activity, advance, after, again, ago, aid, allow, around, away, back, background, backwards, be, bear, bed, behind, being, block, board, body, book, break, bush, by, call, capital, care, career, case, cause, central, chair, change, check, clear, climb, close, content, contents, course, cover, device, distance, document, due, early, en, ensure, event, face, feet, field, film, finance, flat, flow, follow, following, forward, frame, front, fund, further, game, get, give, go, going, grant, ground, guy, hard, head, help, high, hold, index, individual, interest, introduction, late, let, letter, light, line, location, low, master, mature, mean, mount, move, object, open, pack, page, part, parts, pass, pay, person, piece, place, play, player, point, position, print, progress, protection, receive, recommend, remote, rest, return, role, root, rotate, round, run, running, second, secure, see, service, set, setting, sheet, ship, shoulder, side, sign, since, small, someone, staff, stage, stand, start, stay, steel, stop, stream, strong, structure, support, surface, sustain, switch, text, title, transfer, travel, turn, type, unit, voice, vote, waste, whole, wide\n\
    \backwards: away, back, backwards, inside, over\n\
    \bag: abstract, act, activities, activity, amount, and, appropriate, area, bag, ball, base, basket, be, being, box, breast, budget, business, can, case, cause, change, commerce, concern, contact, contract, dog, employment, enterprise, equipment, event, fall, field, flow, function, get, hit, home, individual, interest, land, line, make, mass, matter, net, object, pack, package, palm, part, person, piece, pop, project, rock, round, score, secure, service, ship, shot, skin, someone, store, stream, style, take, thing, third, type, unit, way, whole, win, work\n\
    \bear: accept, act, address, air, allow, animal, answer, apply, author, back, balance, bar, be, bear, being, bring, bush, cause, charge, class, clear, close, company, concern, course, create, deal, design, develop, display, do, drive, effect, experience, face, fashion, father, feature, feel, finance, force, form, found, frame, front, fruit, fund, get, go, guy, have, head, hold, horse, impact, include, individual, institute, interest, keep, lead, let, line, look, make, mean, meet, mother, motion, mount, move, net, object, pack, pass, pay, person, point, port, position, practice, press, pressure, range, receive, reference, respect, rest, ring, round, run, sense, set, ship, short, shoulder, show, someone, stand, stay, still, stream, style, submit, support, sustain, take, test, track, transport, try, turn, value, wish, work\n\
    \becomes: becomes\n\
    \big: adult, bad, big, excellent, fat, full, giving, grand, great, high, important, large, long, main, major, material, mature, much, name, old, significant, very\n\
    \bird: adult, amazon, animal, being, bill, bird, call, cat, cause, chap, character, chat, communication, equipment, female, food, friend, girl, guy, individual, martin, matter, miss, object, person, redshank, someone, tom, unit, watch, whole, woman\n\
    \boy: being, black, boy, cat, cause, chap, child, date, driver, edward, guy, he, individual, issue, male, man, master, object, person, someone, son, white, youth\n\
    \business: accounting, act, action, activity, advertising, agency, architecture, area, art, arts, bag, body, building, business, capacity, career, chair, charge, commerce, commercial, company, concern, construction, content, contract, corporation, culture, custom, deal, doing, education, effort, el, employment, end, engineering, enterprise, event, express, field, finance, firm, fishing, function, funding, game, goal, group, house, industrial, industry, information, input, interest, investment, issue, job, knowledge, land, law, line, literature, magazine, manufacturer, market, marketing, matter, medicine, medium, minister, mission, motion, must, navigation, number, object, office, operation, organization, output, paper, part, people, performance, photography, place, plan, playing, point, politics, pool, position, post, practice, problem, production, program, project, public, publication, publisher, publishing, question, respect, responsibility, retail, role, sector, service, services, shipping, situation, sport, spot, storage, study, subject, talk, target, teaching, technology, thing, topic, trade, trading, traffic, transport, transportation, trust, work, worry\n\
    \by: after, ago, along, among, around, at, back, by, dead, from, in, later, near, next, on, over, part, past, per, round, through, to, upon, via, with\n\
    \car: area, auto, bus, cab, car, construction, electric, first, flat, gas, high, local, low, machine, motor, object, parts, room, structure, taxi, third, transport, unit, van, vehicle, whole, window\n\
    \carol: act, activity, blue, call, carol, communication, dance, do, event, move, music, piece, sing, skip, song, style, talk\n\
    \changed: added, advanced, allowed, become, better, built, called, came, changed, closed, come, completed, created, cut, damaged, described, developed, did, done, feed, fitted, fixed, given, ground, had, held, hit, included, increased, involved, joined, left, let, limited, listed, lost, made, met, mixed, modified, posted, provided, put, received, recommended, recompensed, registered, released, reserved, returned, run, sat, set, shot, sold, started, taken, thought, took, united, updated, went, written, wrote\n\
    \chap: be, being, bird, body, boy, break, cat, cause, change, chap, character, check, clothing, cover, customer, cut, dog, form, good, guy, hand, he, head, human, individual, life, location, male, man, object, one, open, party, pass, person, rent, single, someone, space, unit, valley, whole\n\
    \cheese: be, being, bush, cheese, curd, edam, food, matter, move, object, plant, stop, wind\n\
    \county: city, country, county, district, domain, government, kent, kingdom, land, local, location, nation, object, part, power, region, republic, satellite, state, town, village\n\
    \curd: cheese, curd, food, matter, set, size, tofu, turn\n\
    \dark: amount, area, bad, base, black, blue, brown, close, closed, condition, content, country, dark, day, deep, difficult, hard, knowledge, location, low, lower, night, object, period, region, state, status, unknown, wrong\n\
    \deep: abstract, amount, blue, central, complex, dark, dead, deep, difficult, fat, fixed, full, goddess, grand, great, ground, hard, inside, internal, into, involved, lost, low, main, maximum, middle, object, point, ready, sea, set, sound, strong, total, water, well, wide\n\
    \diaper: clothing, cover, diaper, good, material, nappy, object, unit, whole\n\
    \east: degree, e, east, north, northern, position, south, southern, west, western\n\
    \featured: been, cut, detailed, expert, feature, featured, had, limited, presented, read, said, shown, taken, technical, thought, took, united, were\n\
    \fed: agent, fed, federal, officer, official, secretary, tool\n\
    \filthy: base, black, blue, filthy, low, mean, nasty\n\
    \fish: animal, being, bill, bob, century, char, drive, fish, food, grand, hint, house, individual, jack, ling, mark, matter, net, object, person, school, search, sign, skin, someone, take\n\
    \fitted: able, advanced, appropriate, become, been, changed, developed, did, done, fit, fitted, fixed, given, happy, likely, met, modified, provided, related, relevant, right, run, set, suite, went, were\n\
    \for: after, against, along, as, because, being, cause, for, forward, from, now, on, over, pro, since, so, to, with\n\
    \found: act, answer, author, award, base, based, bear, bed, begin, bottom, brand, break, build, built, burn, cause, char, cost, create, created, cut, defined, determine, develop, developed, did, do, done, effect, end, established, fashion, father, figure, fixed, form, found, frame, ground, impact, install, institute, issue, located, loss, made, make, model, name, object, open, order, pack, pay, payment, plant, print, provide, provided, reason, rest, result, retail, root, rule, sell, set, sold, spot, start, started, stay, supply, support, sustain, work\n\
    \french: break, country, french, land, nation\n\
    \from: after, against, among, by, ex, except, for, from, in, less, near, off, on, out, save, with, without\n\
    \fruit: apple, apricot, bear, benefit, benefits, child, children, clear, coffee, create, date, development, effect, end, ending, event, fair, family, fat, fruit, income, issue, jack, key, kids, lesbian, make, object, orange, output, payment, product, production, products, result, results, return, returns, stone, unit, whole, work\n\
    \gallery: access, area, band, bed, box, channel, communication, connection, construction, course, floor, ford, gallery, group, hall, house, level, museum, object, pass, room, stage, step, story, structure, studio, tate, unit, way, whole, zone\n\
    \genetics: character, content, field, genetics, knowledge, science, study, subject\n\
    \girl: adult, amy, baby, being, bird, cause, child, date, female, friend, girl, individual, issue, love, miss, object, person, piece, someone, woman, youth\n\
    \go: accept, act, action, activity, address, advance, agent, agree, almost, amount, apply, approach, back, be, bear, become, begin, bid, block, board, bob, break, bus, bush, cab, career, cause, chance, change, charge, check, choose, clean, clear, click, climb, close, coast, come, compare, concern, connect, continue, correct, course, court, cover, cross, cut, date, determine, die, discuss, do, dog, doing, double, drive, drug, edge, effective, effort, end, energy, enter, enterprise, event, experience, fall, file, fire, firm, fit, flash, flow, follow, foot, force, ford, fun, function, functional, game, games, get, give, go, graduate, hand, head, hit, hold, home, hours, increase, job, jump, last, lead, leave, left, light, like, live, make, march, match, meet, meeting, mind, miss, motion, motor, mount, move, near, need, offer, operation, opportunity, pack, part, pass, past, performance, period, pink, place, play, point, pop, post, present, process, production, progress, race, range, read, receive, record, reel, release, repair, resort, rest, return, review, ring, rotate, round, row, run, say, scale, school, score, search, see, select, service, set, ship, shot, sing, single, sleep, sound, speed, sport, square, stagger, stand, start, step, still, stop, stream, string, study, success, support, surface, sustain, take, tap, taxi, term, test, thing, thread, thump, time, tool, top, tour, track, transfer, travel, tree, trial, try, turn, use, used, want, waste, weather, welcome, well, whack, wind, wish, work, works, x, zip\n\
    \goddess: content, deep, goddess, hera, knowledge, world\n\
    \great: able, ace, active, bad, basic, being, best, big, capital, cause, central, chief, close, cool, critical, deep, excellent, expert, fast, fat, father, figure, fine, first, full, gear, good, grand, great, hear, high, hot, huge, important, individual, large, leading, long, main, major, manual, master, material, maximum, mean, name, object, official, person, power, primary, senior, significant, someone, something, star, strong, success, top, total, true\n\
    \hens: hens\n\
    \hiding: act, activity, cover, coverage, event, fall, going, hiding, holding\n\
    \hint: act, advice, alarm, amount, assistance, communication, content, display, evidence, example, express, feel, fish, flash, help, hint, idea, index, key, lead, line, look, make, mark, mean, message, move, name, note, notice, open, point, press, reference, reminder, season, selection, show, showing, sign, think, thought, track, warning, wind\n\
    \home: address, at home, available, bag, base, begin, beginning, beyond, cabin, construction, country, court, environment, equipment, family, give, go, group, hall, home, hospital, house, housing, in, internal, location, move, national, nest, object, organization, outside, palace, place, point, provide, range, return, root, set, setting, site, situation, source, state, structure, supply, transfer, travel, unit, unknown, welcome, whole\n\
    \hut: board, box, building, cabin, construction, house, hut, igloo, object, room, structure, unit, whole\n\
    \in: access, advanced, among, amount, approach, at, by, contact, entry, foot, from, hall, home, in, inside, into, latest, metal, minute, modern, near, now, on, popular, respect, then, to, way, with, within\n\
    \inhabited: been, inhabited, located, were\n\
    \irritable: cross, edge, irritable, mean, quick, snappy\n\
    \made: added, advanced, applied, approved, become, been, built, came, changed, closed, come, coming, completed, considered, continued, could, created, custom, cut, designed, developed, did, done, established, expected, fixed, found, given, got, ground, had, held, hit, interested, involved, joined, led, let, made, mixed, modified, presented, published, put, read, received, released, repaid, required, returned, run, saw, seen, selected, set, shown, sold, started, successful, taken, thought, took, went, were, written, wrote\n\
    \meandering: complex, going, involved, meandering, moving, round, running, snarling, turn, turning\n\
    \mixed: added, associated, built, changed, complex, cut, damaged, general, included, increased, involved, joined, made, mixed, modified, off, one, short, united, various, wanted\n\
    \molecular: molecular\n\
    \mother: adult, agent, aid, artist, aunt, author, baby, be, bear, being, bread, care, cause, content, create, father, feed, female, get, help, idea, individual, keep, knowledge, live, ma, make, manufacturer, mary, master, matter, mind, mother, natural, object, old, original, parent, person, root, smith, someone, son, source, support, sustain, think, thought, watch, woman\n\
    \nappy: clothing, diaper, full, gay, good, happy, nappy, object, unit, whole\n\
    \needing: accounting, being, going, having, needing, part, short, taking\n\
    \new: actual, added, additional, again, another, being, beyond, consider, creative, current, different, else, existing, extra, further, green, held, independent, late, latest, modern, more, new, original, other, plus, popular, present, primary, recent, recently, running, smart, unique, young\n\
    \new york: city, new york, ny\n\
    \of: about, of, on, re, regarding, upon\n\
    \on: about, above, across, against, along, among, at, board, by, current, doing, for, forward, from, however, in, near, of, on, over, past, per, possible, re, regarding, through, to, up, upon, with\n\
    \one: a, ace, all, amount, an, any, being, body, cat, certain, chap, character, connect, content, creative, customer, either, entire, figure, good, guy, hand, head, highest, human, i, idea, individual, join, joined, just, knowledge, life, like, link, making, man, mixed, number, one, only, particular, party, person, same, simple, single, some, someone, thought, total, unique, unit, united, wed, whole\n\
    \or: bar, charge, chief, cross, device, difference, field, file, fret, gold, label, metal, or, yellow\n\
    \ornate: detailed, fine, grand, ornate\n\
    \pain: ache, act, be, being, bread, burn, care, cause, change, create, cut, effort, evidence, feel, fire, force, fret, ground, growth, individual, industry, information, input, knowledge, make, object, operation, pain, pay, payment, person, process, rent, smart, someone, state, trial, try, visit, waste, while, wind, work\n\
    \palace: area, building, construction, court, government, group, hall, home, house, housing, kensington, object, organization, palace, room, structure, unit, whole\n\
    \pardon: accept, act, action, agree, allow, amnesty, clear, communication, document, event, feel, free, grant, license, management, paper, papers, pardon, release, write, writing\n\
    \perfect: advance, appropriate, best, better, black, blue, born, category, change, class, clean, clear, close, collection, complete, correct, culture, dead, develop, do, effect, end, entire, exact, excellent, experience, expert, express, family, final, fit, fixed, flat, full, future, gift, global, group, ideal, improve, just, master, mature, model, need, needed, open, past, perfect, positive, present, professional, regular, require, required, right, round, season, simple, sound, thump, top, total, true, very, whole\n\
    \play: ace, act, action, actions, activity, agree, amount, appear, application, apply, approach, article, attention, back, ball, bid, bit, block, book, bottom, break, bring, call, chance, change, character, check, command, communication, complete, consider, content, copy, court, cover, coverage, create, cut, dance, data, deal, develop, device, die, direct, do, document, doing, double, down, drive, effort, employment, entertainment, error, event, face, fiction, field, figure, flash, follow, frame, fun, function, game, get, give, go, golf, half, hit, house, ice, idea, information, instructions, knowledge, let, letter, literature, lot, make, match, matter, meet, message, motion, move, musical, operation, operations, original, output, over, palm, paper, part, pass, performance, period, piece, place, plan, play, playing, point, position, practice, production, program, programme, put, quality, race, range, register, return, review, risk, room, round, run, running, see, service, set, shot, show, single, skip, sound, space, sport, stage, star, start, starting, state, stop, story, study, subject, success, support, switch, take, think, thought, top, travel, treatment, trip, try, turn, use, vehicle, version, way, well, work, working, write, writing\n\
    \port: act, action, actions, activity, address, agent, air, airport, bay, bear, cause, channel, chicago, color, come, cover, custom, device, do, doing, door, drug, face, feature, features, field, food, fremantle, get, goal, have, interface, island, land, left, light, line, lines, location, look, looks, matter, method, methods, mobile, motion, move, near, object, open, out, part, parts, point, port, practice, road, set, ship, side, stop, style, surface, tap, transfer, transport, turn, unit, way, ways, whole, window, wine\n\
    \race: act, action, activity, bed, blood, brand, burn, career, category, channel, character, charge, class, color, community, course, culture, current, description, division, double, drive, estate, event, family, flash, flow, form, game, go, grade, group, head, house, kin, kind, label, level, line, lot, make, mark, match, meet, move, nation, nature, number, object, order, people, place, play, position, post, process, race, rate, rating, register, river, run, running, section, set, show, side, single, society, sort, species, speed, sport, station, status, stock, stream, style, title, track, travel, type, unit, variety, way, whole, zip\n\
    \recompensed: changed, cost, damaged, fixed, given, recompensed, repaid, returned\n\
    \rest: act, amount, back, balance, base, basis, be, bear, bed, bottom, break, change, coast, communication, cool, dead, death, device, die, difference, end, ending, even, event, foot, found, foundation, go, going, ground, guy, holiday, include, keep, move, object, part, pass, peace, place, position, put, release, remainder, rest, ring, rock, round, scale, set, shoulder, sleep, staff, stand, state, stay, step, still, stop, string, support, take, time, unit, vacation, waste, whole, write, writing\n\
    \returning: accounting, coming, getting, giving, going, interesting, making, moving, planning, playing, pricing, programming, reading, return, returning, running, selling, taking, thinking, trading, turn, turning, writing\n\
    \revolves: revolves, rotates\n\
    \ringing: act, communication, content, event, fat, full, going, holding, including, listing, message, moving, property, quality, ring, ringing, round, setting, sound\n\
    \river: amazon, burn, canadian, channel, charles, colorado, columbia, flow, green, james, loire, mobile, ohio, orange, po, race, red, river, run, stream, water, white\n\
    \sample: act, arrangement, case, copy, core, detail, distribution, division, example, experience, have, individual, information, item, knowledge, natural, normal, object, organization, part, particular, piece, practice, regular, remainder, research, sample, section, sector, share, sign, sound, standard, structure, survey, system, take, test, trial, try, type, unit, whole\n\
    \some: a, about, almost, an, any, anything, certain, clean, excellent, expert, good, more, most, one, part, pretty, professional, quick, ready, several, some, something, various\n\
    \son: aunt, being, boy, cause, child, father, individual, issue, male, mother, object, person, s, someone, son\n\
    \south: degree, east, north, northern, position, region, s, south, southern, west, western\n\
    \spot: ace, act, activity, amount, area, band, bar, bit, black, box, brand, bread, business, card, case, chair, change, check, club, commercial, communication, condition, connection, construction, cross, cut, design, device, display, district, end, error, estate, event, evidence, find, foot, found, fret, ground, hair, have, high, hit, install, job, know, light, line, little, location, look, lot, map, mar, mark, material, matter, medium, minimum, mode, music, notice, object, office, pack, paper, pass, picture, place, plant, point, pool, position, post, print, quality, read, reading, receive, region, return, round, score, section, sector, see, sense, set, setting, shot, sign, site, situation, spot, stage, stain, stand, state, station, status, stop, structure, stuff, target, tell, top, unit, view, where, whole, write, writing\n\
    \stop: act, back, bar, bit, block, box, break, call, camera, card, change, check, cheese, clear, click, close, communication, construction, content, cover, cut, depot, determine, device, dog, end, ending, event, field, front, game, give, go, goal, head, help, hold, keep, leave, light, live, location, mark, move, nest, object, open, pack, part, pass, period, phone, place, play, point, port, reference, register, rest, round, see, short, show, sign, sound, spot, stage, stand, state, station, stay, stop, structure, study, stuff, subject, take, tap, top, trip, turn, unit, visit, voice, wall, watch, whole\n\
    \stream: act, action, advance, appear, arrangement, back, bag, bear, burn, career, change, channel, climb, come, couple, course, cross, current, date, drive, enter, event, fall, feed, file, flow, ford, go, group, issue, league, line, link, lot, lots, make, march, mass, maximum, meet, motion, mount, move, much, order, pass, process, progress, race, release, review, river, rotate, row, run, series, set, sheet, show, state, stream, string, travel, water, wind\n\
    \street: being, chance, close, community, court, drive, environment, group, object, opportunity, path, place, road, row, situation, st, state, street, track, unit, way, whole\n\
    \superstitions: lore, superstitions\n\
    \tap: act, action, activity, alarm, apply, available, bar, bay, block, bob, call, channel, click, construction, contact, control, count, cup, cut, dance, device, door, effort, enter, event, eye, feel, give, go, guide, hear, hit, impact, let, listen, make, move, name, object, open, out, palm, part, parts, pink, pop, port, provide, ready, remove, rent, report, request, root, sheet, sign, sound, spring, stop, structure, supply, system, tap, thump, tool, transfer, travel, unit, use, value, whack, whole, work\n\
    \taxi: auto, bus, cab, car, clear, drive, go, machine, motor, move, object, rotate, stage, taxi, transport, travel, unit, vehicle, whole\n\
    \thats: thats\n\
    \the: the\n\
    \the french: le, the french\n\
    \time: act, address, age, agree, always, amount, approach, bit, book, break, but, case, cause, chance, change, come, command, concern, condition, conditions, control, correct, create, culture, date, day, days, dead, determine, do, early, event, ever, everything, example, experience, express, fall, flash, future, gmt, go, history, hour, however, information, knowledge, lead, life, look, make, match, minute, morning, move, night, none, now, often, old, once, open, opportunity, page, past, peace, period, phase, piece, place, plan, point, present, process, program, property, read, reading, record, rest, room, round, say, schedule, season, second, set, shot, show, sometimes, soon, space, square, stage, style, term, things, think, time, times, today, together, tour, turn, value, values, watch, whack, while, yet\n\
    \to: against, among, before, by, end, for, in, into, near, on, order, over, so, through, to, until, up, upon, with\n\
    \toaster: being, cause, friend, good, individual, object, person, someone, toaster, unit, whole\n\
    \town: city, columbia, community, county, district, government, group, local, location, object, paris, place, region, state, town, village, virginia\n\
    \turn: access, accommodation, act, action, activity, address, age, air, always, amount, apparel, appear, apply, axe, back, bank, bear, become, benefit, better, bit, block, bottom, break, build, burn, cause, chance, change, channel, character, check, close, color, come, complete, concern, consider, construction, contract, control, cool, correct, course, cover, create, curd, cut, deal, determine, develop, development, device, die, difference, direct, division, do, doing, double, down, drive, effect, effort, emergency, end, enterprise, event, exchange, express, face, facility, faculty, fall, fashion, feature, features, figure, find, fire, fit, form, format, frame, get, gift, give, go, hand, head, hours, improve, increase, introduction, job, lead, left, level, like, line, lines, look, looks, make, map, march, mature, meandering, meet, mind, mode, model, motion, move, nature, number, object, offer, office, open, operation, opportunity, out, palm, part, pass, performance, period, piece, place, play, point, port, position, power, present, process, production, progress, put, reel, release, repair, request, result, return, returning, right, rotate, round, run, say, sell, send, series, service, set, shirt, shot, show, side, spring, stagger, stand, start, starting, step, stop, structure, style, submit, surface, switch, take, term, thing, time, top, tour, transfer, transport, travel, trip, turn, turning, type, use, variety, version, voice, waste, watch, water, way, whack, wind, work, works, wrong\n\
    \turning: act, action, activity, building, change, clothing, coming, developing, doing, double, emergency, ending, event, giving, going, leading, left, looking, making, manufacturing, meandering, meeting, motion, moving, object, operating, output, part, pass, piece, playing, processing, product, production, return, returning, right, running, selling, setting, showing, side, starting, taking, training, turn, turning, unit, version, whole, working\n\
    \uncooperative: anti, cross, defiant, set, uncooperative\n\
    \unpleasant: bad, black, hard, mean, nasty, unpleasant, wrong\n\
    \unsuitable: bad, inapt, late, order, place, unsuitable, wrong\n\
    \unusual: different, important, original, particular, remote, special, unique, unusual\n\
    \up: above, access, addition, advance, against, build, change, climb, develop, development, forward, graduate, growth, high, improve, increase, jump, mark, mount, move, on, over, pass, pink, progress, ready, spring, step, to, up, upon, wrong\n\
    \vat: archives, bank, bay, bin, box, depot, hold, library, magazine, object, storage, store, unit, vat, whole\n\
    \wardrobe: clothing, collection, furniture, group, object, press, things, unit, wardrobe, whole\n\
    \was: was\n\
    \west: author, degree, east, north, northern, position, region, south, southern, w, west, western\n\
    \word: account, act, address, advice, amount, answer, article, ask, authority, base, bid, book, charge, command, comment, communication, conference, content, data, directory, discussion, event, evidence, express, form, frame, give, goods, head, hear, info, information, kb, know, knowledge, language, latest, letter, light, line, loan, matter, message, move, news, newsletter, note, notice, offer, order, part, password, position, present, press, print, publication, put, question, radio, release, report, root, row, saw, say, score, see, session, show, sign, significant, sound, stand, state, statement, string, style, submit, talk, teaching, television, tell, term, text, think, thought, type, unit, update, voice, will, word, write\n\
    \work: act, action, activities, activity, administration, advance, agency, aid, analysis, annual, answer, application, apply, archives, arrangement, art, article, attention, author, authority, baby, bag, bank, bar, be, bear, become, benefit, bible, book, bottom, bring, business, call, capacity, care, career, catalog, cause, central, chance, change, char, charge, check, child, classic, clean, collection, color, command, commerce, commission, compare, concern, contract, control, copy, count, cover, create, culture, cup, custom, cut, date, dating, deal, design, dictionary, direct, directory, do, document, doing, double, drive, drug, edition, effect, effort, employment, end, energy, enterprise, event, example, exchange, extra, face, facility, farm, fashion, father, feed, fiction, figure, fit, force, form, forward, found, frame, fruit, fun, function, game, gear, get, go, guide, hand, heart, help, hill, hit, hold, impact, industry, institute, instructions, interest, introduction, issue, japan, job, journal, knowledge, lead, learn, learning, letter, line, list, literature, live, location, log, machine, magazine, make, man, management, manual, master, matter, medical, meet, minister, mission, mobile, model, monthly, motion, move, navigation, number, object, office, operation, operations, original, output, page, pain, palm, paper, part, pass, performance, piece, place, plan, plant, play, point, position, post, practice, press, pressure, print, process, product, production, program, project, publication, purpose, read, reader, ready, reason, reference, research, responsibility, result, review, risk, role, rotate, run, running, score, screen, search, series, service, services, set, shop, shot, show, source, staff, stand, state, step, still, structure, studio, study, stuff, sub, success, survey, take, tap, tax, test, testing, text, thing, title, tool, trade, travel, treatment, turn, understand, unit, use, used, vehicle, version, volume, wall, war, watch, weekly, whole, win, work, working, works, write, writing\n\
    \worker: agent, animal, ant, author, baker, being, cause, char, driver, earner, editor, employee, general, guide, hand, help, independent, individual, jack, justice, major, man, master, medium, minister, model, object, officer, official, page, person, poster, printer, private, reader, regular, second, secretary, server, smith, someone, subject, woman, worker\n\
    \working: act, action, active, activity, agency, answer, being, commercial, culture, dating, doing, employment, end, ending, engineering, function, functional, going, holding, interesting, issue, leading, learning, listing, live, living, making, management, manufacturing, meeting, move, moving, object, on, operating, operation, operations, performance, planning, play, playing, practice, processing, reading, reason, resolution, responsibility, result, running, setting, shopping, showing, solution, taking, testing, trading, turning, understanding, unit, using, whole, work, working, writing\n\
    \worry: act, business, care, change, concern, cut, department, dog, dread, feel, fret, get, guide, information, input, interest, knowledge, matter, mind, motion, move, nerve, part, practice, problem, state, test, think, trial, try, worry, wrong\n\
    \york: york\n\
    \"
