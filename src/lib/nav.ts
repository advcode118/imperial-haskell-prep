export interface TopicMeta {
  id: string;
  shortTitle: string;
  title: string;
  examSignal: string;
}

export const TOPICS: TopicMeta[] = [
  {
    id: 'trees-adts',
    shortTitle: 'Trees & ADTs',
    title: 'Trees & Recursive ADTs',
    examSignal: 'Always examined — folds, traversals, invariants',
  },
  {
    id: 'map-set',
    shortTitle: 'Data.Map & Set',
    title: 'Data.Map & Data.Set',
    examSignal: 'Explicit staff warning — new since 2024/25',
  },
  {
    id: 'hof-folds',
    shortTitle: 'HOFs & Folds',
    title: 'Higher-Order Functions, Folds & Foldable',
    examSignal: 'iterate, concatMap, foldr/foldl\', Foldable',
  },
  {
    id: 'fam',
    shortTitle: 'Functor / Monad',
    title: 'Functors, Applicatives & Monads',
    examSignal: 'Not on interim — may appear on Jan final',
  },
  {
    id: 'parsing',
    shortTitle: 'Parsing',
    title: 'Applicative Parsing & Combinators',
    examSignal: 'Notes13 — <$>, <*>, <*, *>, <|>, many/some',
  },
  {
    id: 'typeclasses-records',
    shortTitle: 'Types & Records',
    title: 'Typeclasses, Record Syntax & Algebraic Modeling',
    examSignal: 'Record updates, Eq/Ord/Show/Semigroup/Monoid',
  },
  {
    id: 'efficiency-safety',
    shortTitle: 'Efficiency & Safety',
    title: 'Efficiency, Laziness & Compilation-Safety Refactoring',
    examSignal: 'Complexity, duplicate-work factoring, undefined stubs',
  },
  {
    id: 'ghci-detective',
    shortTitle: 'GHCi Detective',
    title: 'GHCi Closed-Book Detective Drills',
    examSignal: ':browse → :doc/:i → :t without Hoogle',
  },
];

export function getTopicMeta(topicId: string): TopicMeta | undefined {
  return TOPICS.find((t) => t.id === topicId);
}

export const EXAM_TARGET_ISO = '2027-01-06T13:00:00Z';
