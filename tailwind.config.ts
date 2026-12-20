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
          50: "rgb(var(--c-cream-50) / <alpha-value>)",
          100: "rgb(var(--c-cream-100) / <alpha-value>)",
          200: "rgb(var(--c-cream-200) / <alpha-value>)",
          300: "rgb(var(--c-cream-300) / <alpha-value>)",
        },
        cocoa: {
          700: "rgb(var(--c-cocoa-700) / <alpha-value>)",
          800: "rgb(var(--c-cocoa-800) / <alpha-value>)",
          900: "rgb(var(--c-cocoa-900) / <alpha-value>)",
        },
        caramel: {
          300: "rgb(var(--c-caramel-300) / <alpha-value>)",
          400: "rgb(var(--c-caramel-400) / <alpha-value>)",
          500: "rgb(var(--c-caramel-500) / <alpha-value>)",
          600: "rgb(var(--c-caramel-600) / <alpha-value>)",
        },
        berry: {
          50: "rgb(var(--c-berry-50) / <alpha-value>)",
          100: "rgb(var(--c-berry-100) / <alpha-value>)",
          400: "rgb(var(--c-berry-400) / <alpha-value>)",
          500: "rgb(var(--c-berry-500) / <alpha-value>)",
          600: "rgb(var(--c-berry-600) / <alpha-value>)",
        },
        pistachio: {
          100: "rgb(var(--c-pistachio-100) / <alpha-value>)",
          500: "rgb(var(--c-pistachio-500) / <alpha-value>)",
        },
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        page: "rgb(var(--c-page) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "system-ui", "sans-serif"],
        serif: ["var(--font-lora)", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 8px 28px rgb(var(--shadow-rgb) / 0.08)",
        card: "0 6px 20px rgb(var(--shadow-rgb) / 0.07)",
        glow: "0 10px 30px rgb(var(--glow-rgb) / 0.28)",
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
