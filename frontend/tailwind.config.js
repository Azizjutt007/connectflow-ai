/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f2f6ff',
          100: '#e2ebff',
          200: '#c6d6ff',
          300: '#9db5ff',
          400: '#6d8bff',
          500: '#4361ee',
          600: '#3548d4',
          700: '#2b39ab',
          800: '#26318a',
          900: '#232c6f',
        },
      },
    },
  },
  plugins: [],
};
