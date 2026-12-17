/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Cairo', 'system-ui', '-apple-system', 'Segoe UI', 'Tahoma', 'sans-serif'] },
      colors: {
        paper: '#FAF8F4',
        surface: '#FFFFFF',
        ink: { DEFAULT: '#1B1C1A', soft: '#4A4B47', mute: '#6E6F69' },
        line: { DEFAULT: '#E6E2D9', strong: '#D3CEC2' },
        emerald: { 50: '#ECF6F1', 100: '#D3EBDF', 500: '#138A62', 600: '#0F7552', 700: '#0B5E42', 800: '#084832' },
      },
      borderRadius: { DEFAULT: '6px', lg: '10px' },
      boxShadow: { soft: '0 1px 2px rgba(27,28,26,.04), 0 1px 0 rgba(27,28,26,.02)' },
    },
  },
  plugins: [],
};
