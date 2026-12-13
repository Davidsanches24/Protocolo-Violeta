/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        violeta: {
          primary: '#713B8F',
          secondary: '#A77BC2',
          light: '#F2EAF6',
        },
        azul: {
          institutional: '#24669B',
          light: '#91C3DF',
        },
        gris: {
          light: '#F4F3F6',
          dark: '#34313A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
