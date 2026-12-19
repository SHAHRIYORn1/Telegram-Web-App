import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#FFF9F4",
          100: "#FFF1E6",
          200: "#F7E4D4",
          300: "#EED5BE",
        },
        cocoa: {
          700: "#5A342E",
          800: "#3A1F1C",
          900: "#251312",
        },
        caramel: {
          300: "#EBC48F",
          400: "#D9A86A",
          500: "#C4874A",
          600: "#A8672E",
        },
        berry: {
          50: "#FFF5F7",
          100: "#FCE8EC",
          400: "#D96A7F",
          500: "#C14D67",
          600: "#A33852",
        },
        pistachio: {
          100: "#EEF6EC",
          500: "#7FA87A",
        },
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
        serif: ["var(--font-playfair)", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 8px 28px rgba(58, 31, 28, 0.08)",
        card: "0 6px 20px rgba(58, 31, 28, 0.07)",
        glow: "0 10px 30px rgba(193, 77, 103, 0.25)",
      },
      borderRadius: {
        "3xl": "1.75rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.55s ease-out both",
        "fade-in": "fade-in 0.4s ease-out both",
        "scale-in": "scale-in 0.35s ease-out both",
        float: "float 4s ease-in-out infinite",
        shimmer: "shimmer 1.8s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
