/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        tactical: {
          bg: '#090d16',
          surface: '#111827',
          panel: '#161f30',
          border: '#25324a',
          accent: '#38bdf8',
          police: '#3b82f6',
          thief: '#ef4444',
          gold: '#f59e0b',
          emerald: '#10b981',
          muted: '#94a3b8',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
