import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/Home';
import { NotFoundPage } from './pages/NotFound';

// Workbench pages pull in CodeMirror; load them on demand so Home stays light.
const GhciPage = lazy(() => import('./pages/Ghci').then((m) => ({ default: m.GhciPage })));
const TechniquePage = lazy(() =>
  import('./pages/Technique').then((m) => ({ default: m.TechniquePage })),
);
const DrillsIndexPage = lazy(() =>
  import('./pages/Drills').then((m) => ({ default: m.DrillsIndexPage })),
);
const DrillQuestionPage = lazy(() =>
  import('./pages/Drills').then((m) => ({ default: m.DrillQuestionPage })),
);
const ExamsIndexPage = lazy(() => import('./pages/Exam').then((m) => ({ default: m.ExamsIndexPage })));
const ExamWorkbenchPage = lazy(() =>
  import('./pages/Exam').then((m) => ({ default: m.ExamWorkbenchPage })),
);

function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <p className="route-loading" role="status">
          Loading…
        </p>
      }
    >
      {children}
    </Suspense>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="ghci" element={<Lazy><GhciPage /></Lazy>} />
        <Route path="technique" element={<Lazy><TechniquePage /></Lazy>} />
        <Route path="drills" element={<Lazy><DrillsIndexPage /></Lazy>} />
        <Route path="drills/:topic" element={<Lazy><DrillsIndexPage /></Lazy>} />
        <Route path="drills/:topic/:drillId" element={<Lazy><DrillQuestionPage /></Lazy>} />
        <Route path="exams" element={<Lazy><ExamsIndexPage /></Lazy>} />
        <Route path="exams/:paperId" element={<Lazy><ExamWorkbenchPage /></Lazy>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
