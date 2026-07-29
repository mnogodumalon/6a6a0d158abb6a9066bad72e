import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import PublicPagesAdmin from '@/pages/PublicPagesAdmin';
import MitarbeiterPage from '@/pages/MitarbeiterPage';
import MitarbeiterDetailPage from '@/pages/MitarbeiterDetailPage';
import AnlagenPage from '@/pages/AnlagenPage';
import AnlagenDetailPage from '@/pages/AnlagenDetailPage';
import GeraetePage from '@/pages/GeraetePage';
import GeraeteDetailPage from '@/pages/GeraeteDetailPage';
import MaengelmelderPage from '@/pages/MaengelmelderPage';
import MaengelmelderDetailPage from '@/pages/MaengelmelderDetailPage';
import EinsaetzePage from '@/pages/EinsaetzePage';
import EinsaetzeDetailPage from '@/pages/EinsaetzeDetailPage';
// <custom:imports>
// </custom:imports>

// Lazy: public pages live outside <Layout> and only load on /#/public/:slug —
// dashboard users never pay for them, anonymous visitors skip the dashboard.
const PublicPage = lazy(() => import('@/pages/public/PublicPage'));

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/:slug" element={<Suspense fallback={null}><PublicPage /></Suspense>} />
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="mitarbeiter" element={<MitarbeiterPage />} />
                <Route path="mitarbeiter/:id" element={<MitarbeiterDetailPage />} />
                <Route path="anlagen" element={<AnlagenPage />} />
                <Route path="anlagen/:id" element={<AnlagenDetailPage />} />
                <Route path="geraete" element={<GeraetePage />} />
                <Route path="geraete/:id" element={<GeraeteDetailPage />} />
                <Route path="maengelmelder" element={<MaengelmelderPage />} />
                <Route path="maengelmelder/:id" element={<MaengelmelderDetailPage />} />
                <Route path="einsaetze" element={<EinsaetzePage />} />
                <Route path="einsaetze/:id" element={<EinsaetzeDetailPage />} />
                <Route path="admin" element={<AdminPage />} />
                <Route path="verwaltung/oeffentliche-seiten" element={<PublicPagesAdmin />} />
                {/* <custom:routes> */}
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
