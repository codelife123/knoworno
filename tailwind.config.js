/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      fontFamily: {
        display: ['Fraunces_900Black'],
        'display-bold': ['Fraunces_800ExtraBold'],
        body: ['PlusJakartaSans_500Medium'],
        'body-semibold': ['PlusJakartaSans_600SemiBold'],
        'body-bold': ['PlusJakartaSans_700Bold'],
        'body-extrabold': ['PlusJakartaSans_800ExtraBold'],
      },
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
