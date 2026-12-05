/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEEAFF',
          100: '#D4CCFF',
          200: '#A899FF',
          300: '#7C66FF',
          400: '#5533FF',
          500: '#3300FF',
          600: '#2200CC',
          700: '#1A0099',
          800: '#110066',
          900: '#090033',
        },
        // Identité OUTAM : encre noire + or (logo, page d'accueil)
        ink: {
          50: '#F6F5F2',
          100: '#ECEAE4',
          200: '#D9D5CB',
          300: '#B5AFA2',
          400: '#8A8476',
          500: '#615C51',
          600: '#45413A',
          700: '#2E2B26',
          800: '#1C1A17',
          900: '#12110F',
          950: '#0A0A0A',
        },
        gold: {
          50: '#FCF9E8',
          100: '#F8F1C7',
          200: '#F0E39A',
          300: '#E8D673',
          400: '#E0CD57',
          500: '#C4A94D',
          600: '#9E853A',
          700: '#76622C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Montserrat', 'sans-serif'],
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'pop-in': { from: { opacity: '0', transform: 'scale(.97)' }, to: { opacity: '1', transform: 'scale(1)' } },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        'fade-up': 'fade-up .22s ease-out backwards',
        'sheet-up': 'sheet-up .28s cubic-bezier(.2,.8,.2,1) both',
        'pop-in': 'pop-in .18s ease-out both',
        'fade-in': 'fade-in .2s ease-out both',
      },
    },
  },
  plugins: [],
};
