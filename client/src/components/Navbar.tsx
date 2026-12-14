import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarHeart, Heart, Images, LayoutDashboard, LogIn, LogOut, Mail, Menu, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ThemeSwitcher from './ThemeSwitcher';
import { initials } from '../utils/date';

const LINKS = [
  { to: '/', label: 'Home', icon: Heart },
  { to: '/memories', label: 'Memories', icon: Images },
  { to: '/timeline', label: 'Our Story', icon: Sparkles },
  { to: '/letters', label: 'Letters', icon: Mail },
  { to: '/special-days', label: 'Special Days', icon: CalendarHeart },
];

export function Navbar() {
  const { user, settings, logout, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out', 'Our memories are locked away until you return.');
    navigate('/login', { replace: true });
  };

  const coupleMark = initials(settings?.yourName || user?.name || 'M', settings?.partnerName || 'L');

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:px-5 sm:pt-5">
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className={`flex w-full max-w-6xl items-center justify-between gap-3 rounded-full border px-3 py-2 transition-all duration-500 sm:px-4 ${
          scrolled
            ? 'border-edge bg-panel-strong shadow-soft backdrop-blur-2xl'
            : 'border-edge bg-panel shadow-soft backdrop-blur-xl'
        }`}
      >
        <Link to="/" className="group flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2">
          <span className="relative grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-pink-400 via-pink-500 to-pink-600 text-white shadow-soft transition group-hover:scale-105">
            <Heart size={16} fill="currentColor" strokeWidth={0} />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-panel-strong" />
          </span>
          <span className="flex min-w-0 flex-col leading-none">
            <span className="truncate font-display text-[15px] tracking-tight text-ink-600">Our Love Story</span>
            <span className="mt-1 truncate text-[9px] font-medium uppercase tracking-[0.28em] text-blush-600">{coupleMark} · forever</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 md:flex">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className="relative rounded-full px-2.5 py-2 lg:px-3.5"
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-blush-100 to-cream-200 edge-highlight"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  ) : null}
                  <span
                    className={`relative z-10 flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium transition lg:text-[13px] ${
                      isActive ? 'text-ink-600' : 'text-ink-300 hover:text-ink-500'
                    }`}
                  >
                    {link.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeSwitcher className="hidden sm:inline-flex" />
          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className="hidden items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-3 py-2 text-[12px] font-medium text-white shadow-soft transition hover:-translate-y-0.5 hover:from-pink-600 hover:to-pink-700 sm:inline-flex lg:px-4"
              >
                <LayoutDashboard size={14} />
                {/* Icon only between sm and lg so the nav links still fit. */}
                <span className="hidden lg:inline">Dashboard</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-icon hidden sm:inline-flex"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-3.5 py-2 text-[12px] font-medium text-white shadow-soft transition hover:-translate-y-0.5 hover:from-pink-600 hover:to-pink-700 sm:px-4"
            >
              <LogIn size={14} />
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="btn-icon md:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-x-3 top-[4.75rem] z-40 origin-top rounded-4xl border border-edge bg-panel-strong p-3 shadow-lift backdrop-blur-2xl sm:inset-x-5 md:hidden"
          >
            <div className="flex flex-col">
              {LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition ${
                      isActive ? 'bg-blush-100 text-ink-600' : 'text-ink-400 hover:bg-cream-100'
                    }`
                  }
                >
                  <link.icon size={16} />
                  {link.label}
                </NavLink>
              ))}
              <div className="my-2 h-px bg-blush-200/70" />
              <ThemeSwitcher variant="menu" className="px-4 py-2.5" />
              <div className="my-2 h-px bg-blush-200/70" />
              {isAuthenticated ? (
                <>
                  <Link
                    to="/dashboard"
                    className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-ink-400 transition hover:bg-cream-100"
                  >
                    <LayoutDashboard size={16} />
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm text-ink-400 transition hover:bg-cream-100"
                  >
                    <LogOut size={16} />
                    Sign out
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-ink-400 transition hover:bg-cream-100"
                >
                  <LogIn size={16} />
                  Sign in as the owner
                </Link>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

export default Navbar;
