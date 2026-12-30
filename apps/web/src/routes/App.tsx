import { Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '../components/AppShell';
import { ThemeToggle } from '../components/ThemeToggle';
import { LandingPage } from '../pages/LandingPage';
import { ReaderPage } from '../pages/ReaderPage';
import { StudioPage } from '../pages/StudioPage';

/**
 * Top-level route table for the studio shell.
 *
 * @returns The routed application with shared chrome and theme toggle.
 */
export function App() {
  return (
    <>
      <AppShell>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/studio" element={<StudioPage />} />
          <Route path="/reader/:projectId" element={<ReaderPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      <ThemeToggle />
    </>
  );
}
