/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F7F7F3",
        ink: "#131512",
        lime: { DEFAULT: "#BFF747", dark: "#9BE815" },
        moss: "#3F6A44",
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "sans-serif"],
        serif: ["Instrument Serif", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(19,21,18,.04), 0 8px 30px rgba(19,21,18,.06)",
        lift: "0 2px 4px rgba(19,21,18,.05), 0 16px 40px rgba(19,21,18,.10)",
      },
    },
  },
  plugins: [],
};
