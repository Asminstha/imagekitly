/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--ik-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: token('bg'), surface: token('surface'), surface2: token('surface2'),
        ink: token('ink'), muted: token('muted'), line: token('line'),
        accent: token('accent'), 'accent-deep': token('accent-deep'), 'accent-soft': token('accent-soft'),
        ok: token('ok'), warn: token('warn'), bad: token('bad'),
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 rgb(var(--ik-line) / 0.6), 0 8px 24px -12px rgb(var(--ik-shadow) / 0.25)',
        pop: '0 20px 50px -20px rgb(var(--ik-shadow) / 0.45)',
      },
      borderRadius: { xl2: '1.25rem' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        stripe: { '0%': { backgroundPosition: '0 0' }, '100%': { backgroundPosition: '28px 0' } },
      },
      animation: { stripe: 'stripe 0.9s linear infinite' },
    },
  },
  plugins: [],
};
