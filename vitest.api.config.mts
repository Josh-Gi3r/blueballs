import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({ wrangler: { configPath: "./wrangler.api.jsonc" } }),
  ],
  test: {
    include: ["workers/api/test/**/*.test.js"],
    // Real money flows take seconds on a busy machine; the assertions are unchanged.
    testTimeout: 30_000,
  },
});
