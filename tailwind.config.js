export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1b2430",
        desk: "#eef0f4",
        rule: "#d5dae3",
        marker: "#ffe14d",
        navy: "#243b6b",
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
        serif: ['"Newsreader"', "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
