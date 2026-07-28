/** @type {import('tailwindcss').Config} */

module.exports = {

  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],

  theme: {

    extend: {

      fontFamily: {

        sans: ['var(--app-font)', 'Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'],

      },

      colors: {

        brand: {

          50: '#eef7ff',

          100: '#dceeff',

          200: '#b8dcff',

          300: '#80d8ff',

          400: '#4fc3f7',

          500: '#2962ff',

          600: '#2563eb',

          700: '#1d4ed8',

          800: '#312e81',

          900: '#311b92',

          950: '#1e1b4b',

        },

      },

      backgroundImage: {

        'brand-gradient': 'var(--gradient-accent)',

        'sidebar-gradient': 'var(--gradient-sidebar)',

        'primary-gradient': 'var(--gradient-primary)',

      },

    },

  },

  plugins: [],

};

