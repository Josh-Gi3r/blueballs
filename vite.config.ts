import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite's own list with Safari 14 raised to 14.1: esbuild 0.28 no longer
// rewrites destructuring for the Safari 14.0 bug.
const target = ["es2020", "chrome87", "edge88", "firefox78", "safari14.1"];

export default defineConfig({
  plugins: [react()],
  build: { target },
  optimizeDeps: { esbuildOptions: { target } },
  server: { port: 5280, strictPort: true },
  preview: { port: 5280, strictPort: true },
});
