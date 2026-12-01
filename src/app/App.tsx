import { Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../features/auth/AuthProvider';
import { LoginPage } from '../features/auth/LoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ExamSetupPage } from '../features/exams/ExamSetupPage';
import { ExamRunnerPage } from '../features/exams/ExamRunnerPage';
import { ExamResultPage } from '../features/exams/ExamResultPage';
import { LeaderboardPage } from '../features/leaderboard/LeaderboardPage';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { AppShell } from '../components/layout/AppShell';

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user ? <>{children}</> : <Navigate to="/entrar" replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/" element={<Protected><AppShell /></Protected>}>
        <Route index element={<DashboardPage />} />
        <Route path="materias/:slug" element={<ExamSetupPage />} />
        <Route path="apostilas/:slug" element={<ExamSetupPage />} />
        <Route path="simulado/:attemptId" element={<ExamRunnerPage />} />
        <Route path="resultado/:attemptId" element={<ExamResultPage />} />
        <Route path="ranking/:slug" element={<LeaderboardPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
