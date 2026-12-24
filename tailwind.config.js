/** Colours come from CSS variables in index.css, so light and dark share one set of names. */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './*.tsx', './components/**/*.tsx'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: token('paper'),
        well: token('well'),
        ink: token('ink'),
        muted: token('muted'),
        accent: token('accent'),
        signal: token('signal'),
      },
      fontFamily: {
        sans: ['"Archivo Variable"', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
