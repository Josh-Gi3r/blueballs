/** Give each test file its own database, so tests that run together cannot
 * lock each other or write into a developer's local data. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

if (!process.env.DB_PATH) {
  const folder = mkdtempSync(join(tmpdir(), "blueballs-test-"));
  process.env.DB_PATH = join(folder, "test.sqlite");
  process.once("exit", () => rmSync(folder, { recursive: true, force: true }));
}
