import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import SiteLayout from './layouts/SiteLayout';
import Home from './pages/Home';
import Login from './pages/Login';
import Memories from './pages/Memories';
import Timeline from './pages/Timeline';
import LoveLetters from './pages/LoveLetters';
import SpecialDays from './pages/SpecialDays';
import Dashboard from './pages/Dashboard';
import NotFound from './pages/NotFound';
import { useAuth } from './context/AuthContext';

function GuestOnly({ children }: { children: JSX.Element }) {
  const { status } = useAuth();
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return children;
}

export function App() {
  return (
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
  );
}

export default App;
