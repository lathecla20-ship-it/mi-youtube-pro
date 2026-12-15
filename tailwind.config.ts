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
        ytbg: "#0f0f0f",
        ytsurface: "#18181b",
        ytcard: "#1f1f23",
        ytred: "#ff0000",
      },
    },
  },
  plugins: [],
};
export default config;
