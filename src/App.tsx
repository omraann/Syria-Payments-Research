import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing';
import Survey from './pages/Survey';
import Privacy from './pages/Privacy';
import NotFound from './pages/NotFound';

// Admin is code-split so the public survey stays tiny on slow mobile connections.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/survey" element={<Survey />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<div className="p-10 text-center text-ink-mute" dir="ltr">Loading…</div>}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
