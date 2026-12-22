/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#05060A',
          900: '#080A0F',
          850: '#0B0E14',
          800: '#10131B',
          750: '#141822',
          700: '#1A1F2B',
          600: '#232936',
        },
        line: '#232936',
        line2: '#2E3646',
        txt: '#E8EBF2',
        muted: '#8A93A8',
        faint: '#5C6478',
        brand: { DEFAULT: '#7C5CFF', soft: '#9B82FF', deep: '#5B3FE0' },
        aqua: '#22D3EE',
        ok: '#34D399',
        warn: '#FBBF24',
        bad: '#F87171',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(124,92,255,.35), 0 18px 50px -18px rgba(124,92,255,.55)',
        card: '0 1px 0 0 rgba(255,255,255,.04) inset, 0 18px 40px -28px rgba(0,0,0,.9)',
        lift: '0 24px 60px -30px rgba(0,0,0,.95)',
        'glow-aqua': '0 0 0 1px rgba(34,211,238,.35), 0 18px 50px -18px rgba(34,211,238,.5)',
        'glow-warn': '0 0 0 1px rgba(251,191,36,.4), 0 18px 50px -18px rgba(251,191,36,.55)',
      },
      backgroundImage: {
        'brand-grad': 'linear-gradient(135deg, #7C5CFF 0%, #22D3EE 100%)',
        'brand-grad-x': 'linear-gradient(90deg, #7C5CFF 0%, #B06BFF 35%, #22D3EE 70%, #7C5CFF 100%)',
        'warn-grad': 'linear-gradient(135deg, #FBBF24 0%, #F59E0B 55%, #FB923C 100%)',
        'panel-grad': 'linear-gradient(180deg, rgba(255,255,255,.035) 0%, rgba(255,255,255,0) 55%)',
        grid: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,.06) 1px, transparent 0)',
      },
      animation: {
        'fade-up': 'fadeUp .35s cubic-bezier(.22,.61,.36,1) both',
        'fade-in': 'fadeIn .22s ease-out both',
        pop: 'pop .26s cubic-bezier(.22,.61,.36,1) both',
        shimmer: 'shimmer 1.8s linear infinite',
        breathe: 'breathe 2.6s ease-in-out infinite',
        scan: 'scan 2.4s linear infinite',
        drift: 'drift 18s ease-in-out infinite',
        sheen: 'sheen 3.2s ease-in-out infinite',
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'floatSlow 12s ease-in-out infinite',
        'spin-slow': 'spinSlow 18s linear infinite',
        'gradient-x': 'gradientX 6s ease infinite',
        'pulse-soft': 'pulseSoft 3.2s ease-in-out infinite',
        'toast-bar': 'toastBar 4.2s linear forwards',
        beam: 'beam 6.5s ease-in-out infinite',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        pop: {
          '0%': { opacity: '0', transform: 'translateY(10px) scale(.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        breathe: {
          '0%, 100%': { opacity: '.55' },
          '50%': { opacity: '1' },
        },
        scan: {
          '0%': { transform: 'translateY(-110%)' },
          '100%': { transform: 'translateY(560%)' },
        },
        drift: {
          '0%, 100%': { transform: 'translate3d(0,0,0) scale(1)' },
          '50%': { transform: 'translate3d(2%, -2%, 0) scale(1.06)' },
        },
        sheen: {
          '0%': { transform: 'translateX(-140%) skewX(-18deg)' },
          '60%, 100%': { transform: 'translateX(240%) skewX(-18deg)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translate3d(0,0,0) scale(1)' },
          '50%': { transform: 'translate3d(0,-14px,0) scale(1.04)' },
        },
        spinSlow: {
          to: { transform: 'rotate(360deg)' },
        },
        gradientX: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '.6' },
        },
        toastBar: {
          '0%': { width: '100%' },
          '100%': { width: '0%' },
        },
        beam: {
          '0%': { transform: 'translateX(-60%) skewX(-18deg)', opacity: '0' },
          '15%': { opacity: '1' },
          '55%, 100%': { transform: 'translateX(360%) skewX(-18deg)', opacity: '0' },
        },
      },
    },
  },
  plugins: [],
}