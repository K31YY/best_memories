/**
 * Every colour below resolves to a CSS custom property declared in src/index.css,
 * so the whole UI re-themes by swapping variables on <html data-theme="…">.
 * Never hard-code a hex value in a component — add or reuse a token instead.
 * @type {import('tailwindcss').Config}
 */
const scale = (name) =>
  [50, 100, 200, 300, 400, 500, 600, 700].reduce((tokens, step) => {
    tokens[step] = `rgb(var(--${name}-${step}) / <alpha-value>)`;
    return tokens;
  }, /** @type {Record<string,string>} */ ({}));

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Surface tints
        paper: 'rgb(var(--paper) / <alpha-value>)',
        'paper-soft': 'rgb(var(--paper-soft) / <alpha-value>)',
        // Glass / card fills (alpha baked into the token)
        panel: 'rgb(var(--panel) / var(--panel-a))',
        'panel-strong': 'rgb(var(--panel-strong) / var(--panel-strong-a))',
        'panel-hover': 'rgb(var(--panel-hover) / var(--panel-hover-a))',
        edge: 'rgb(var(--edge) / var(--edge-a))',
        scrim: 'rgb(var(--scrim) / var(--scrim-a))',
        // Pink accent ramp: tints on light, luminous on dark
        blush: { DEFAULT: 'rgb(var(--blush-500) / <alpha-value>)', ...scale('blush') },
        // Surface ramp (cream)
        cream: { DEFAULT: 'rgb(var(--cream-200) / <alpha-value>)', ...scale('cream') },
        // Text + hairline ramp (inverts on dark)
        ink: { DEFAULT: 'rgb(var(--ink-500) / <alpha-value>)', ...scale('ink') },
        // Stable romantic fills used under white text
        pink: { DEFAULT: 'rgb(var(--pink-500) / <alpha-value>)', ...scale('pink') },
        // Stable deep panels: heroes, footers, lightbox
        deep: { DEFAULT: 'rgb(var(--deep-500) / <alpha-value>)', ...scale('deep') },
        gold: '#D9B382',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Outfit', 'system-ui', 'sans-serif'],
        hand: ['Caveat', 'cursive'],
      },
      boxShadow: {
        soft: 'var(--shadow-soft)',
        lift: 'var(--shadow-lift)',
        glow: 'var(--shadow-glow)',
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.75rem',
      },
      backgroundImage: {
        'romance-radial':
          'radial-gradient(1200px 600px at 15% -10%, rgb(var(--glow-1) / var(--glow-1-a)) 0%, transparent 60%), radial-gradient(900px 500px at 90% 0%, rgb(var(--glow-2) / var(--glow-2-a)) 0%, transparent 55%), radial-gradient(1000px 700px at 50% 110%, rgb(var(--glow-3) / var(--glow-3-a)) 0%, transparent 60%)',
      },
      keyframes: {
        floaty: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        driftUp: {
          '0%': { transform: 'translate3d(0, 10vh, 0) scale(0.9)', opacity: '0' },
          '10%': { opacity: '0.8' },
          '90%': { opacity: '0.6' },
          '100%': { transform: 'translate3d(var(--drift, 30px), -110vh, 0) scale(1.1)', opacity: '0' },
        },
        shimmer: {
          '0%': { backgroundPosition: '0% 50%' },
          '100%': { backgroundPosition: '200% 50%' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '0.9', transform: 'scale(1.06)' },
        },
      },
      animation: {
        floaty: 'floaty 6s ease-in-out infinite',
        driftUp: 'driftUp linear infinite',
        shimmer: 'shimmer 6s linear infinite',
        pulseSoft: 'pulseSoft 5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
