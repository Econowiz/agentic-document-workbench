/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#11131a",
        muted: "#6f7281",
        line: "#e6e8ee",
        panel: "#ffffff",
        canvas: "#e8edf3",
        accent: "#ef2f91",
        blue: "#2f80ed",
        success: "#23bd76",
        warning: "#f49b32",
      },
      boxShadow: {
        panel: "0 18px 50px rgba(30, 41, 59, 0.08)",
        soft: "0 24px 70px rgba(35, 47, 70, 0.14)",
        popover: "0 24px 60px rgba(17, 19, 26, 0.16)",
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
