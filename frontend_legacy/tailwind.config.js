/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Dark Studio 深色创作工具风格
        studio: {
          bg: '#0d0e11',
          panel: '#14161b',
          panel2: '#1a1d23',
          border: '#262a33',
          border2: '#333846',
          text: '#e6e8ec',
          muted: '#8b91a0',
          accent: '#6c8cff',
          accent2: '#8b5cf6',
          danger: '#f05252',
          success: '#34d399',
        },
      },
    },
  },
  plugins: [],
}
