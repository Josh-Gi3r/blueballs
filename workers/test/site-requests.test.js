import { describe, expect, it } from "vitest";
import site from "../site/index.js";

const PAGE =
  '<html><head><title>x</title><meta property="og:url" content="" /></head><body><div id="root"></div></body></html>';
const env = {
  LOCAL_DEV: "true",
  ASSETS: {
    fetch: async () =>
      new Response(PAGE, { headers: { "content-type": "text/html" } }),
  },
};
const get = (path, init, extra = {}) =>
  site.fetch(new Request(`https://blueballs.tech${path}`, init), {
    ...env,
    ...extra,
  });

describe("Site request handling", () => {
  it("copies a dollar sign in the path as plain text", async () => {
    const response = await get("/none$'");
    const html = await response.text();
    expect(response.status).toBe(404);
    expect(html.split("</body>")).toHaveLength(2);
    expect(html).toContain('content="https://blueballs.tech/none$\'"');
  });

  it("publishes a contact for security reports that has not expired", async () => {
    const response = await get("/.well-known/security.txt");
    const text = await response.text();
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(text).toMatch(/^Contact: https:\/\//m);
    const expires = Date.parse(text.match(/^Expires: (.+)$/m)[1]);
    expect(expires).toBeGreaterThan(Date.now());
  });

  it("refuses a socket on the Builder chat route", async () => {
    const response = await get("/v2/builder-agent/chat", {
      headers: { upgrade: "websocket", "x-api-key": "k" },
    });
    expect(response.status).toBe(400);
  });

  it("limits how many events one source can write", async () => {
    const EVENTS_RATE_LIMITER = { limit: async () => ({ success: false }) };
    const response = await get(
      "/api/events",
      { method: "POST", body: "{}" },
      { EVENTS_RATE_LIMITER },
    );
    expect(response.status).toBe(429);
  });
});
