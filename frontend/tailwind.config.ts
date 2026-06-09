import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        void: "#02040C",
        deep: "#060D1E",
        surface: "#0C1830",
        raised: "#132240",
        hover: "#1B3055",
        active: "#253D66",
        ink: {
          primary: "#E4EBF5",
          secondary: "#7A98BC",
          muted: "#3A5674",
          dim: "#1E3552",
        },
        accent: {
          gold: "#B7892D",
          "gold-soft": "#D4A857",
          emerald: "#2E9E6B",
          "emerald-bright": "#3DB87D",
          coral: "#C2453A",
          "coral-soft": "#D8695C",
        },
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        mono: ["JetBrains Mono", "SF Mono", "Menlo", "monospace"],
        body: ["Plus Jakarta Sans", "sans-serif"],
      },
      animation: {
        "fade-in": "fadeIn 0.4s ease-out",
        "slide-up": "slideUp 0.5s ease-out",
        "slide-right": "slideRight 0.3s ease-out",
        "pulse-slow": "pulse 3s ease-in-out infinite",
        shimmer: "shimmer 1.8s linear infinite",
        float: "float 5s ease-in-out infinite",
        "spin-slow": "spin 8s linear infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideRight: {
          "0%": { opacity: "0", transform: "translateX(-16px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
      boxShadow: {
        blue: "0 0 24px rgba(26, 112, 238, 0.35)",
        cyan: "0 0 24px rgba(0, 217, 245, 0.25)",
        gold: "0 0 24px rgba(232, 160, 32, 0.25)",
        card: "0 4px 24px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255,255,255,0.03)",
      },
    },
  },
  plugins: [],
};

export default config;
