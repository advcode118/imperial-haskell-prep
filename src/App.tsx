import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DrillQuestionPage, DrillsIndexPage } from './pages/Drills';
import { ExamsIndexPage, ExamWorkbenchPage } from './pages/Exam';
import { GhciPage } from './pages/Ghci';
import { HomePage } from './pages/Home';
import { NotFoundPage } from './pages/NotFound';
import { TechniquePage } from './pages/Technique';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="ghci" element={<GhciPage />} />
        <Route path="technique" element={<TechniquePage />} />
        <Route path="drills" element={<DrillsIndexPage />} />
        <Route path="drills/:topic" element={<DrillsIndexPage />} />
        <Route path="drills/:topic/:drillId" element={<DrillQuestionPage />} />
        <Route path="exams" element={<ExamsIndexPage />} />
        <Route path="exams/:paperId" element={<ExamWorkbenchPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
