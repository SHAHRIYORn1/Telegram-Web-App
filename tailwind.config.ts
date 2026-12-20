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
          50: "#FBF8F1",
          100: "#F5EFE3",
          200: "#E9DFCC",
          300: "#D9C9AC",
        },
        cocoa: {
          700: "#33503F",
          800: "#20392C",
          900: "#10261B",
        },
        caramel: {
          300: "#E6D2A2",
          400: "#D2B375",
          500: "#B58F4A",
          600: "#8F6B2E",
        },
        berry: {
          50: "#FAF1ED",
          100: "#F3E1D9",
          400: "#B5735B",
          500: "#9A5841",
          600: "#7A4130",
        },
        pistachio: {
          100: "#EDF3EA",
          500: "#7C9A78",
        },
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "system-ui", "sans-serif"],
        serif: ["var(--font-lora)", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 8px 28px rgba(16, 38, 27, 0.08)",
        card: "0 6px 20px rgba(16, 38, 27, 0.07)",
        glow: "0 10px 30px rgba(154, 88, 65, 0.25)",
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
