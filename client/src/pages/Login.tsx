import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Heart, KeyRound, Lock, Mail, Sparkles } from 'lucide-react';
import HeartBackground from '../components/HeartBackground';
import FloatingHearts from '../components/FloatingHearts';
import ThemeSwitcher from '../components/ThemeSwitcher';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { formatDate } from '../utils/date';

export function Login() {
  const { login, settings } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Login · Our Love Story';
  }, []);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success('Welcome home', 'The door is unlocked. Our memories are waiting.');
      navigate(redirectTo, { replace: true });
    } catch (submitError) {
      setError(getErrorMessage(submitError, 'We could not sign you in.'));
    } finally {
      setSubmitting(false);
    }
  };

  const you = settings?.yourName || 'Me';
  const partner = settings?.partnerName || 'My Love';

  return (
    <div className="relative min-h-screen overflow-hidden">
      <HeartBackground />

      <div className="absolute right-3 top-3 z-20 sm:right-6 sm:top-6">
        <ThemeSwitcher />
      </div>

      {/* pt-24 keeps the floating theme switcher clear of the card on phones. */}
      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-5 pb-10 pt-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-10">
        {/* Romantic side panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative hidden flex-col justify-between lg:flex"
        >
          <FloatingHearts count={10} />

          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-edge bg-panel px-4 py-2 text-[10px] font-medium uppercase tracking-[0.3em] text-ink-400 backdrop-blur">
              <Lock size={11} /> the owner's door · everyone may read
            </span>

            <h1 className="mt-8 max-w-lg text-[2.9rem] leading-[1.05] tracking-tight text-ink-600">
              Every moment with you is my
              <span className="relative ml-2 inline-block font-display italic text-blush-700">
                favourite
                <svg
                  className="absolute -bottom-2 left-0 w-full text-blush-400"
                  height="10"
                  viewBox="0 0 200 10"
                  fill="none"
                  aria-hidden
                >
                  <path d="M2 7C40 2 90 2 198 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </span>{' '}
              memory.
            </h1>

            <p className="mt-6 max-w-md text-sm leading-relaxed text-ink-300">
              A quiet little world where our photographs, letters and chapters live. No strangers, no noise — only{' '}
              {you} &amp; {partner}.
            </p>

            <div className="mt-10 flex flex-wrap gap-2">
              {[
                { icon: <Heart size={12} />, label: 'Shared photo gallery' },
                { icon: <Sparkles size={12} />, label: 'Our story timeline' },
                { icon: <MailIcon />, label: 'Handwritten letters' },
              ].map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-panel px-3 py-1.5 text-[11px] text-ink-400 backdrop-blur"
                >
                  {item.icon} {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative mt-12 flex items-center gap-4">
            <div className="flex -space-x-2">
              <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-white/70 bg-gradient-to-br from-pink-400 to-pink-600 font-display text-sm text-white">
                {you[0]}
              </span>
              <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-white/70 bg-gradient-to-br from-deep-400 to-deep-600 font-display text-sm text-white">
                {partner[0]}
              </span>
            </div>
            <div>
              <p className="font-hand text-xl leading-none text-ink-500">
                {you} &amp; {partner}
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.26em] text-blush-600">
                since {formatDate(settings?.anniversaryDate) || '1 August 2024'}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Login card */}
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-md"
        >
          <div className="pointer-events-none absolute -inset-3 rounded-[2.6rem] bg-gradient-to-br from-blush-300/50 via-transparent to-cream-200/70 blur-2xl" />

          <div className="relative overflow-hidden rounded-[2.2rem] border border-edge bg-panel-strong p-6 shadow-lift backdrop-blur-2xl sm:p-9">
            <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-pink-400 to-pink-600 text-white shadow-soft">
                <Heart size={20} fill="currentColor" strokeWidth={0} />
              </span>
              <h2 className="mt-5 text-2xl leading-tight sm:text-[28px]">Welcome back, love</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">
                Sign in to open our little world of photos, letters and dates.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <div>
                <label className="field-label" htmlFor="email">
                  <Mail size={11} className="mr-1 inline" /> Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="field"
                  placeholder="you@ourlovestory.love"
                />
              </div>

              <div>
                <label className="field-label" htmlFor="password">
                  <KeyRound size={11} className="mr-1 inline" /> Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="field pr-12"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink-200 transition hover:bg-blush-100 hover:text-ink-500"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {error ? (
                <motion.p
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="rounded-2xl border border-blush-300 bg-blush-50 px-4 py-3 text-sm text-blush-700"
                >
                  {error}
                </motion.p>
              ) : null}

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5">
                {submitting ? 'Unlocking our world...' : 'Enter our world'}
                {!submitting ? <ArrowRight size={16} /> : null}
              </button>
            </form>

            <div className="mt-6 flex items-center gap-3">
              <span className="h-px flex-1 bg-blush-200" />
              <Heart size={12} className="text-blush-400" fill="currentColor" strokeWidth={0} />
              <span className="h-px flex-1 bg-blush-200" />
            </div>

            <p className="mt-5 text-center text-[11px] leading-relaxed text-ink-200 lg:text-left">
              Only the two of us can sign in and edit. Everyone else can still wander through the photos, letters and
              dates.
            </p>

            <Link
              to="/"
              className="mt-5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-blush-700 underline decoration-blush-300 underline-offset-4 transition hover:text-blush-600"
            >
              Just visiting? Browse our story <ArrowRight size={12} />
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function MailIcon() {
  return <Mail size={12} />;
}

export default Login;
