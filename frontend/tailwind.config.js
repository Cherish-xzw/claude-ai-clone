/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        claude: {
          orange: '#CC785C',
          'orange-hover': '#B36B4F',
          bg: '#F5F5F5',
          'bg-dark': '#1A1A1A',
          surface: '#FFFFFF',
          'surface-dark': '#2A2A2A',
          'text-dark': '#E5E5E5',
          border: '#E5E5E5',
          'border-dark': '#404040',
        }
      },
      fontFamily: {
        sans: ['Inter', 'SF Pro', 'Roboto', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'Monaco', 'monospace'],
      },
    },
  },
  plugins: [],
}