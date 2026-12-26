import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { guideDocument } from "./workers/site/guides.js";

// Vite's own list with Safari 14 raised to 14.1: esbuild 0.28 no longer
// rewrites destructuring for the Safari 14.0 bug.
const target = ["es2020", "chrome87", "edge88", "firefox78", "safari14.1"];

// The site worker serves the guides; do the same while developing.
const guides: Plugin = {
  name: "guides",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const html = guideDocument((request.url ?? "").split("?")[0]);
      if (!html) return next();
      response.setHeader("content-type", "text/html; charset=utf-8");
      response.end(html);
    });
  },
};

export default defineConfig({
  plugins: [react(), guides],
  build: { target },
  optimizeDeps: { esbuildOptions: { target } },
  server: { port: 5280, strictPort: true },
  preview: { port: 5280, strictPort: true },
});
