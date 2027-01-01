import { describe, expect, test } from "bun:test";
import type { AccountResponse } from "../lib/api.ts";

describe("web API contracts", () => {
  test("accepts the account shape used by the dashboard", () => {
    const account: AccountResponse = { accountId: "demo", balance: "10000", realizedPnl: "0", position: null };
    expect(account.balance).toBe("10000");
    expect(account.position).toEqual(null);
  });
});
