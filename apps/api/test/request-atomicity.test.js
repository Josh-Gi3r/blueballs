import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const dir = mkdtempSync(join(tmpdir(), "blueballs-request-atomicity-"));
process.env.DB_PATH = join(dir, "request-atomicity.sqlite");

const { db, emit, inRequestScope, post } = await import("../src/lib.js");
// Any registered table will do: this proves the transaction, not the resource.
const commands = db.quotes;

test.after(() => rmSync(dir, { recursive: true, force: true }));

test("a failed financial request leaves no resource, ledger or event trace", async () => {
  const beforeLedger = db.ledger.length;
  const beforeEvents = db.events.length;

  await assert.rejects(
    inRequestScope(async () => {
      commands.set("cmd_failed", { id: "cmd_failed", status: "started" });
      post(
        [
          {
            account: "external:atomicity-source",
            currency: "EUR",
            amount: -100n,
          },
          {
            account: "external:atomicity-destination",
            currency: "EUR",
            amount: 100n,
          },
        ],
        "request atomicity rollback probe",
      );
      emit(
        "atomicity.probe",
        { command: "cmd_failed" },
        { tenantId: "ten_atomicity" },
      );
      throw new Error("forced failure after money and event staging");
    }),
    /forced failure/,
  );

  assert.equal(commands.has("cmd_failed"), false);
  assert.equal(db.ledger.length, beforeLedger);
  assert.equal(db.events.length, beforeEvents);
});

test("a successful financial request commits resource, ledger and event together", async () => {
  const beforeLedger = db.ledger.length;
  const beforeEvents = db.events.length;

  await inRequestScope(async () => {
    commands.set("cmd_ok", { id: "cmd_ok", status: "started" });
    post(
      [
        {
          account: "external:atomicity-source",
          currency: "EUR",
          amount: -250n,
        },
        {
          account: "external:atomicity-destination",
          currency: "EUR",
          amount: 250n,
        },
      ],
      "request atomicity commit probe",
    );
    emit(
      "atomicity.probe",
      { command: "cmd_ok" },
      { tenantId: "ten_atomicity" },
    );
    commands.get("cmd_ok").status = "completed";
  });

  assert.equal(commands.get("cmd_ok").status, "completed");
  assert.equal(db.ledger.length, beforeLedger + 2);
  assert.equal(db.events.length, beforeEvents + 1);
});

test("records never share an object borrowed from another record", async () => {
  await inRequestScope(async () => {
    db.quotes.set("borrowed_from", {
      id: "borrowed_from",
      amount: { amount: "10.00" },
    });
  });
  await inRequestScope(async () => {
    const { amount } = db.quotes.get("borrowed_from");
    db.transfers.set("borrower", {
      id: "borrower",
      amount,
      history: [{ amount }],
    });
  });
  await inRequestScope(async () => {
    db.transfers.get("borrower").amount.amount = "99.00";
    db.transfers
      .get("borrower")
      .history.push({ amount: db.quotes.get("borrowed_from").amount });
  });

  assert.equal(db.quotes.get("borrowed_from").amount.amount, "10.00");
  assert.equal(db.transfers.get("borrower").amount.amount, "99.00");
  assert.equal(db.transfers.get("borrower").history[0].amount.amount, "10.00");

  // The pre-change copy must still be possible, and must restore cleanly.
  await assert.rejects(
    inRequestScope(async () => {
      db.transfers.get("borrower").status = "changed";
      throw new Error("forced failure");
    }),
    /forced failure/,
  );
  assert.equal(db.transfers.get("borrower").status, undefined);
});

test("copying or moving a whole record leaves the original independent", async () => {
  await inRequestScope(async () => {
    db.quotes.set("original", { id: "original", lines: [{ n: 1 }, { n: 2 }] });
  });
  await inRequestScope(async () => {
    db.quotes.set("copy", db.quotes.get("original"));
    db.transfers.set("holder", { id: "holder", list: [] });
    db.transfers.get("holder").list.push(db.quotes.get("original"));
    db.transfers.get("holder").first = db.quotes.get("original").lines[0];
  });
  await inRequestScope(async () => {
    db.quotes.get("copy").lines[0].n = 10;
    db.transfers.get("holder").list[0].lines[1].n = 20;
    db.transfers.get("holder").first.n = 30;
  });
  assert.deepEqual(
    db.quotes.get("original").lines.map((line) => line.n),
    [1, 2],
  );

  // Replacing a record from its own parts must still roll back cleanly.
  await inRequestScope(async () => {
    db.quotes.set("original", { ...db.quotes.get("original"), state: "new" });
  });
  await assert.rejects(
    inRequestScope(async () => {
      const row = db.quotes.get("original");
      row.lines.reverse();
      row.lines[0].n = 99;
      throw new Error("forced failure");
    }),
    /forced failure/,
  );
  assert.deepEqual(JSON.parse(JSON.stringify(db.quotes.get("original"))), {
    id: "original",
    lines: [{ n: 1 }, { n: 2 }],
    state: "new",
  });
});

test("one new object stored in two records becomes two objects", async () => {
  await inRequestScope(async () => {
    const address = { city: "Paris" };
    db.quotes.set("twin_a", { id: "twin_a", address });
    db.transfers.set("twin_b", { id: "twin_b", address, all: [address] });
  });
  const city = () => [
    db.quotes.get("twin_a").address.city,
    db.transfers.get("twin_b").address.city,
  ];
  await inRequestScope(async () => {
    db.transfers.get("twin_b").address.city = "Rome";
  });
  assert.deepEqual(city(), ["Paris", "Rome"]);
  await assert.rejects(
    inRequestScope(async () => {
      db.quotes.get("twin_a").address.city = "Oslo";
      throw new Error("forced failure");
    }),
    /forced failure/,
  );
  assert.deepEqual(city(), ["Paris", "Rome"]);

  // Storing the same row again after giving it a borrowed part.
  const row = { id: "twin_c" };
  await inRequestScope(async () => {
    db.transfers.set("twin_c", row);
    row.address = db.quotes.get("twin_a").address;
    db.transfers.set("twin_c", row);
  });
  await inRequestScope(async () => {
    db.transfers.get("twin_c").address.city = "Lima";
  });
  assert.deepEqual(city(), ["Paris", "Rome"]);
});
