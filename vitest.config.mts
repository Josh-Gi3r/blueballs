import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./workers/test/wrangler.jsonc" },
    }),
  ],
  test: {
    include: ["workers/test/**/*.test.{js,ts}"],
    // Real money flows take seconds on a busy machine; the assertions are unchanged.
    testTimeout: 30_000,
  },
});
