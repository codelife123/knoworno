/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: '#ffb44d',
        forest: '#092224',
        paper: '#f3f1e7',
        mint: '#dcecdf',
      },
    },
  },
  plugins: [],
};
