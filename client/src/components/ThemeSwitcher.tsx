import { Moon, MoonStar, Sun } from 'lucide-react';
import { THEMES, useTheme } from '../context/ThemeContext';
import type { ThemeName } from '../context/ThemeContext';

const ICONS: Record<ThemeName, typeof Sun> = {
  light: Sun,
  dark: Moon,
  night: MoonStar,
};

interface ThemeSwitcherProps {
  /** `pill` for the navbar, `menu` for the mobile sheet. */
  variant?: 'pill' | 'menu';
  className?: string;
}

/**
 * Three-way day / dark / night switch. Both dark palettes are true dark themes —
 * "night" is the cooler, dimmer one for late reading — so the choice is stored
 * per device and applied before first paint by the boot script in index.html.
 */
export function ThemeSwitcher({ variant = 'pill', className = '' }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();

  if (variant === 'menu') {
    return (
      <div className={`flex items-center justify-between gap-3 ${className}`}>
        <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-ink-300">Theme</span>
        <div role="group" aria-label="Colour theme" className="flex items-center gap-1">
          {THEMES.map((item) => {
            const Icon = ICONS[item.name];
            const active = theme === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => setTheme(item.name)}
                aria-pressed={active}
                title={item.hint}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-pink-500 to-pink-400 text-white shadow-[0_8px_18px_-10px_rgb(var(--pink-600)/0.9)]'
                    : 'text-ink-400 hover:bg-panel-hover hover:text-ink-600'
                }`}
              >
                <Icon size={13} />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className={`inline-flex items-center gap-0.5 rounded-full border border-edge bg-panel p-1 shadow-soft backdrop-blur ${className}`}
    >
      {THEMES.map((item) => {
        const Icon = ICONS[item.name];
        const active = theme === item.name;
        return (
          <button
            key={item.name}
            type="button"
            onClick={() => setTheme(item.name)}
            aria-pressed={active}
            title={`${item.label} — ${item.hint}`}
            className={`grid h-7 w-7 place-items-center rounded-full transition ${
              active
                ? 'bg-gradient-to-br from-pink-500 to-pink-400 text-white shadow-[0_8px_18px_-10px_rgb(var(--pink-600)/0.95)]'
                : 'text-ink-300 hover:bg-panel-hover hover:text-ink-600'
            }`}
          >
            <Icon size={13} />
            <span className="sr-only">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default ThemeSwitcher;
