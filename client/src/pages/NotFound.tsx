import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Heart, Search } from 'lucide-react';
import HeartBackground from '../components/HeartBackground';
import FloatingHearts from '../components/FloatingHearts';

export function NotFound() {
  useEffect(() => {
    document.title = 'Lost in our story · Our Love Story';
  }, []);

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-5 py-16">
      <HeartBackground />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md"
      >
        <FloatingHearts count={8} />

        <div className="surface relative overflow-hidden px-8 py-12 text-center">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-blush-200/60 blur-2xl" />

          <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-pink-400 to-pink-600 text-white shadow-soft">
            <Heart size={26} fill="currentColor" strokeWidth={0} />
          </span>

          <p className="relative mt-5 text-[11px] font-medium uppercase tracking-[0.34em] text-blush-600">404 · a wrong turn</p>
          <h1 className="relative mt-3 text-3xl leading-tight sm:text-[2.2rem]">This page wandered off</h1>
          <p className="relative mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-300">
            Like a photograph slipped out of the album — it is not here. Everything else we keep is still waiting,
            exactly where you left it.
          </p>

          <div className="relative mt-7 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
            <Link to="/" className="btn-primary">
              <ArrowLeft size={15} /> Back to our home
            </Link>
            <Link to="/memories" className="btn-secondary">
              <Search size={14} /> Search our memories
            </Link>
          </div>

          <p className="relative mt-6 font-hand text-xl text-ink-200">every path leads back to you</p>
        </div>
      </motion.div>
    </div>
  );
}

export default NotFound;
