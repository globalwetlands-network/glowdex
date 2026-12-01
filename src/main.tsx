import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import posthog from 'posthog-js';
import { PostHogProvider } from 'posthog-js/react';
import './styles/globals.css';
import { LoadingState } from '@/app/components/LoadingState';
import { MapAppErrorBoundary } from '@/app/components/MapAppErrorBoundary';
import { LandingPage } from '@/features/landing/components/LandingPage';
import { posthogOptions } from '@/features/analytics/posthogOptions';

// Lazy so the landing page doesn't download the map app (mapbox-gl, plotly, …)
// up front. The Hero preloads this same chunk in the background.
const App = lazy(() => import('@/app/App'));

const POSTHOG_ENABLED = import.meta.env.VITE_PUBLIC_POSTHOG_ENABLED === 'true';
const POSTHOG_KEY = import.meta.env.VITE_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = import.meta.env.VITE_PUBLIC_POSTHOG_HOST;
const ENVIRONMENT = import.meta.env.VITE_PUBLIC_ENVIRONMENT as
  | string
  | undefined;
const CONFERENCE_MODE = import.meta.env.VITE_PUBLIC_CONFERENCE_MODE === 'true';

const isPostHogConfigured = Boolean(
  POSTHOG_ENABLED && POSTHOG_KEY && POSTHOG_HOST,
);

if (isPostHogConfigured) {
  posthog.init(POSTHOG_KEY, posthogOptions(POSTHOG_HOST, ENVIRONMENT));

  if (CONFERENCE_MODE) {
    posthog.group('conference', 'mmm7_2026');
  }
}

const routes = (
  <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route
      path="/map"
      element={
        <MapAppErrorBoundary>
          <Suspense fallback={<LoadingState />}>
            <App />
          </Suspense>
        </MapAppErrorBoundary>
      }
    />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      {isPostHogConfigured ? (
        <PostHogProvider client={posthog}>{routes}</PostHogProvider>
      ) : (
        routes
      )}
    </BrowserRouter>
  </StrictMode>,
);
