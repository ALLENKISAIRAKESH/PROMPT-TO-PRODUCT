import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui/toast';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { CertificatesPortalPage } from './pages/CertificatesPortalPage';
import { LandingPage } from './pages/LandingPage';
import { PublicVerifyPage } from './pages/PublicVerifyPage';

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/certificates" element={<CertificatesPortalPage />} />
          <Route path="/verify" element={<PublicVerifyPage />} />
          <Route path="/admin" element={<AdminPortalPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
