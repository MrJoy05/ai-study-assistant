import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172026",
        paper: "#fbfaf7",
        moss: "#506a5a",
        coral: "#d86b4f",
        gold: "#d8a236",
        lagoon: "#245b66",
        cyber: {
          bg: "#05070d",
          panel: "#0b1020",
          panel2: "#11182b",
          text: "#eef6ff",
          muted: "#9fb0c7",
          cyan: "#27e2ff",
          mint: "#75f2c8",
          pink: "#ff4fd8",
          gold: "#ffd166"
        }
      },
      boxShadow: {
        soft: "0 18px 60px rgba(23, 32, 38, 0.12)"
      }
    }
  },
  plugins: []
};

export default config;
