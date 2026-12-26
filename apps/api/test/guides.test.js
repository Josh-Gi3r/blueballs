import assert from "node:assert/strict";
import test from "node:test";
import {
  GUIDES,
  GUIDE_PATHS,
  guideDocument,
} from "../../../workers/site/guides.js";
import { llmsText, sitemapXml } from "../../../workers/site/crawler-pages.js";
import { createApiFixture } from "./helpers/api-process.js";

for (const guide of GUIDES) {
  test(`every published request works in order: ${guide.slug}`, async (t) => {
    const api = await createApiFixture();
    t.after(() => api.close());
    const saved = {};
    const fill = (text) =>
      text.replace(/\$([A-Z]+)/g, (_match, name) => {
        assert.ok(saved[name], `${name} is used before it is saved`);
        return saved[name];
      });
    for (const step of guide.steps) {
      const response = await api.request(step.method, fill(step.path), {
        key: saved.KEY,
        body:
          step.method === "POST"
            ? JSON.parse(fill(JSON.stringify(step.body ?? {})))
            : undefined,
      });
      assert.ok(
        response.status >= 200 && response.status < 300,
        `${step.title}: ${response.status} ${JSON.stringify(response.body)}`,
      );
      for (const [name, field] of Object.entries(step.save ?? {})) {
        saved[name] = response.body[field];
      }
    }
  });
}

test("every guide is complete, linked and discoverable", () => {
  for (const path of GUIDE_PATHS) {
    const html = guideDocument(path);
    assert.equal(html.match(/<h1>/g).length, 1, path);
    assert.match(
      html,
      new RegExp(`rel="canonical" href="https://blueballs.tech${path}"`),
    );
    JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]);
    assert.ok(
      sitemapXml().includes(`<loc>https://blueballs.tech${path}</loc>`),
    );
    assert.ok(llmsText().includes(`https://blueballs.tech${path}`));
    for (const [, target] of html.matchAll(/href="(\/guides[^"]*)"/g)) {
      assert.ok(GUIDE_PATHS.includes(target), `${path} links to ${target}`);
    }
  }
  for (const guide of GUIDES) {
    const words = guide.answer.split(/\s+/).length;
    assert.ok(words >= 40 && words <= 65, `${guide.slug}: ${words} words`);
    assert.ok(guide.description.length <= 160, `${guide.slug} description`);
  }
  assert.equal(guideDocument("/guides/unknown"), null);
});
