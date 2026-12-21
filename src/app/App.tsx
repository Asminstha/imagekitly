import { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Layout } from '../components/Layout';
import { Skeleton, ToastProvider } from '../components/ui';
import { ThemeProvider } from '../hooks/useTheme';

// Route-level code splitting: each page (and the codecs it needs) is fetched on demand.
const HomePage = lazy(() => import('../pages/HomePage'));
const EditorPage = lazy(() => import('../pages/EditorPage'));
const Workspaces = {
  Convert: lazy(() => import('../pages/WorkspacePages').then((m) => ({ default: m.ConvertPage }))),
  Compress: lazy(() => import('../pages/WorkspacePages').then((m) => ({ default: m.CompressPage }))),
  Resize: lazy(() => import('../pages/WorkspacePages').then((m) => ({ default: m.ResizePage }))),
  Bulk: lazy(() => import('../pages/WorkspacePages').then((m) => ({ default: m.BulkPage }))),
  Tool: lazy(() => import('../pages/WorkspacePages').then((m) => ({ default: m.ToolPage }))),
};
const GuidePage = lazy(() => import('../pages/GuidePage'));
const info = (name: 'ToolsPage' | 'PricingPage' | 'AboutPage' | 'ContactPage' | 'PrivacyPage' | 'TermsPage' | 'CookiesPage' | 'NotFoundPage') =>
  lazy(() => import('../pages/InfoPages').then((m) => ({ default: m[name] })));
const ToolsPage = info('ToolsPage'); const PricingPage = info('PricingPage'); const AboutPage = info('AboutPage');
const ContactPage = info('ContactPage'); const PrivacyPage = info('PrivacyPage'); const TermsPage = info('TermsPage');
const CookiesPage = info('CookiesPage'); const NotFoundPage = info('NotFoundPage');

function PageFallback() {
  return (
    <div className="container-ik space-y-4 py-12" role="status" aria-label="Loading page">
      <Skeleton className="h-10 w-2/3" /><Skeleton className="h-5 w-1/2" /><Skeleton className="h-64 w-full" />
    </div>
  );
}

function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/convert" element={<Workspaces.Convert />} />
          <Route path="/compress" element={<Workspaces.Compress />} />
          <Route path="/resize" element={<Workspaces.Resize />} />
          <Route path="/editor" element={<EditorPage />} />
          <Route path="/bulk" element={<Workspaces.Bulk />} />
          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/tools/:slug" element={<Workspaces.Tool />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/cookies" element={<CookiesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      {/* reducedMotion="user" makes Framer Motion honour the OS "reduce motion" setting */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <Layout><AppRoutes /></Layout>
        </ToastProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
