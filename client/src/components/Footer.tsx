import { Link } from 'react-router-dom';
import { Heart, Instagram, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatDate, initials } from '../utils/date';

const LINK_GROUPS = [
  {
    title: 'Our world',
    links: [
      { to: '/', label: 'Home' },
      { to: '/memories', label: 'Memories' },
      { to: '/timeline', label: 'Our Story' },
    ],
  },
  {
    title: 'Keepsakes',
    links: [
      { to: '/letters', label: 'Love Letters' },
      { to: '/special-days', label: 'Special Days' },
      { to: '/dashboard', label: 'Dashboard' },
    ],
  },
];

export function Footer() {
  const { settings, isAuthenticated } = useAuth();
  const you = settings?.yourName || 'Me';
  const partner = settings?.partnerName || 'My Love';
  const year = new Date().getFullYear();

  // The dashboard is the only owner-only destination, so guests do not see it.
  const linkGroups = LINK_GROUPS.map((group) => ({
    ...group,
    links: group.links.filter((link) => link.to !== '/dashboard' || isAuthenticated),
  }));

  return (
    <footer className="relative mt-24 overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blush-300 to-transparent" />
      <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-pink-400 to-pink-600 text-white shadow-soft">
                <Heart size={18} fill="currentColor" strokeWidth={0} />
              </span>
              <div>
                <p className="font-display text-lg leading-tight text-ink-600">Our Love Story</p>
                <p className="text-[10px] uppercase tracking-[0.3em] text-blush-600">
                  {initials(you, partner)} · since {formatDate(settings?.anniversaryDate) || '1 August 2025'}
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-sm font-hand text-2xl leading-snug text-ink-400">
              {you} &amp; {partner}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-300">
              A tiny corner of the internet we keep for each other — every photo, every letter, every ordinary Tuesday
              that somehow became unforgettable. Open to read, ours to edit.
            </p>
          </div>

          {linkGroups.map((group) => (
            <div key={group.title}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-ink-200">{group.title}</p>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="group inline-flex items-center gap-2 text-sm text-ink-400 transition hover:text-ink-600"
                    >
                      <span className="h-1 w-1 rounded-full bg-blush-400 transition group-hover:w-3" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-blush-200/60 pt-6 text-xs text-ink-300 sm:flex-row">
          <p className="flex items-center gap-1.5">
            Made with
            <Heart size={12} className="text-blush-500" fill="currentColor" strokeWidth={0} />
            for {partner} · {year}
          </p>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <Mail size={12} /> open to read
            </span>
            <span className="h-3 w-px bg-blush-200" />
            <span className="inline-flex items-center gap-1.5">
              <Instagram size={12} /> ours to edit
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
