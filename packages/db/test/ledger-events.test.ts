import { describe, expect, test } from "bun:test";
import { assertBalanced, accountDelta, minorUnitsToDecimal } from "../src/ledger.ts";
import { hashEvent, verifyEvent } from "../src/events.ts";

const transaction = {
  id: "tx-1",
  entries: [
    { id: "entry-1", transactionId: "tx-1", accountId: "user-1", asset: "USDC", amount: 100n, direction: "debit" as const, reason: "funding" },
    { id: "entry-2", transactionId: "tx-1", accountId: "system", asset: "USDC", amount: 100n, direction: "credit" as const, reason: "funding" }
  ]
};

describe("ledger and event contracts", () => {
  test("accepts balanced transactions and calculates account delta", () => {
    assertBalanced(transaction);
    expect(accountDelta(transaction.entries, "user-1", "USDC")).toBe(100n);
  });
  test("rejects unbalanced transactions", () => {
    expect(() => assertBalanced({ ...transaction, entries: transaction.entries.slice(0, 1) })).toThrow("ledger_transaction_requires_two_entries");
  });
  test("serializes fixed-decimal ledger amounts for PostgreSQL", () => {
    expect(minorUnitsToDecimal(100_250_000n)).toBe("100.25");
    expect(minorUnitsToDecimal(1n)).toBe("0.000001");
  });
  test("hashes and verifies canonical event envelopes", async () => {
    const unsigned = { id: "event-1", version: 1 as const, sequence: 1, market: "BTC_USDC", type: "price.tick", occurredAt: 100, payload: { price: "10000", source: "backpack" } };
    const event = { ...unsigned, hash: await hashEvent(unsigned) };
    expect(await verifyEvent(event)).toBe(true);
    expect(await verifyEvent({ ...event, payload: { price: "9000", source: "backpack" } })).toBe(false);
  });
});
