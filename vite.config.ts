import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// `base: './'` keeps asset URLs relative so the same build works on
// GitHub Pages project sites (https://<user>.github.io/streak-os/).
export default defineConfig({
  plugins: [react()],
  base: "./",
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    css: false,
  },
});
