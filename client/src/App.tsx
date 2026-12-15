import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import SiteLayout from './layouts/SiteLayout';
import Home from './pages/Home';
import { HeartLoader } from './components/HeartLoader';
import { useAuth } from './context/AuthContext';

// Secondary routes are split into their own chunks so the landing page loads
// without shipping the admin dashboard and every form modal up front.
const Login = lazy(() => import('./pages/Login'));
const Memories = lazy(() => import('./pages/Memories'));
const Timeline = lazy(() => import('./pages/Timeline'));
const LoveLetters = lazy(() => import('./pages/LoveLetters'));
const SpecialDays = lazy(() => import('./pages/SpecialDays'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const NotFound = lazy(() => import('./pages/NotFound'));

function GuestOnly({ children }: { children: JSX.Element }) {
  const { status } = useAuth();
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return children;
}

export function App() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <HeartLoader label="Opening our little world" />
        </div>
      }
    >
      <Routes>
        <Route
          path="/login"
          element={
            <GuestOnly>
              <Login />
            </GuestOnly>
          }
        />

        {/* The album is public; only the control room needs a session. */}
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="memories" element={<Memories />} />
          <Route path="timeline" element={<Timeline />} />
          <Route path="letters" element={<LoveLetters />} />
          <Route path="special-days" element={<SpecialDays />} />

          <Route element={<ProtectedRoute />}>
            <Route path="dashboard" element={<Dashboard />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export default App;
