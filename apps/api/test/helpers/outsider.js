import assert from "node:assert/strict";

const RECORD_ID = /\b[a-z]+_[A-Za-z0-9]{12,}\b/;

/** Replays a customer's valid calls as an unrelated customer. Each call that
 * names a record must be refused (or, for a search, find nothing), so a passing suite shows that no endpoint
 * hands one customer's record to another. */
export function createOutsider() {
  let key;
  const refused = new Set();
  const allowed = [];
  return {
    refused,
    allowed,
    async arrive(api) {
      key = (await api.signup("outsider@example.test")).key;
    },
    async attempt(api, method, path, options = {}) {
      if (!key || !options.key) return;
      const named = `${path} ${JSON.stringify(options.body ?? {})}`;
      if (!RECORD_ID.test(named)) return;
      const response = await api.request(method, path, { ...options, key });
      const call = `${method} ${path.replace(new RegExp(RECORD_ID, "g"), ":id")}`;
      const records = response.body?.data;
      const emptySearch = Array.isArray(records) && records.length === 0;
      if (response.status >= 400 || emptySearch) refused.add(call);
      else allowed.push(`${call} -> ${JSON.stringify(response.body)}`);
    },
    check(minimum) {
      assert.deepEqual(allowed, [], "an outsider reached a customer's record");
      assert.ok(refused.size >= minimum, `only ${refused.size} calls refused`);
    },
  };
}
