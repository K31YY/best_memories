import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import HeartBackground from '../components/HeartBackground';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

export function SiteLayout() {
  const location = useLocation();
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative flex min-h-screen flex-col">
      <ScrollToTop />
      <HeartBackground />
      <Navbar />
      <main className="flex-1 pt-24 sm:pt-28">
        {/* Entry-only animation: an exit that can be interrupted by a fast second
            navigation used to leave this wrapper stuck at opacity 0. */}
        <motion.div
          key={location.pathname}
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
      <Footer />
    </div>
  );
}

export default SiteLayout;
