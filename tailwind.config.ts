import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#effaf4",
          100: "#d8f3e3",
          200: "#b3e6ca",
          300: "#7fd2a9",
          400: "#47b783",
          500: "#249b68",
          600: "#167d53",
          700: "#136445",
          800: "#124f38",
          900: "#10412f",
          950: "#08251a",
        },
        maple: {
          400: "#f05252",
          500: "#e03131",
          600: "#c92a2a",
        },
        ink: "#06140f",
        paper: "#f6f5f1",
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          '"Helvetica Neue"',
          "Arial",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16, 24, 20, 0.04), 0 1px 3px rgba(16, 24, 20, 0.06)",
        lift: "0 10px 30px -12px rgba(6, 20, 15, 0.25)",
      },
    },
  },
  plugins: [],
};
export default config;
