/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
          950: '#082f49',
        },
      },
      keyframes: {
        'scan-line': {
          '0%, 100%': { transform: 'translateY(-40px)', opacity: '0.5' },
          '50%': { transform: 'translateY(40px)', opacity: '1' },
        },
      },
      animation: {
        'scan-line': 'scan-line 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
