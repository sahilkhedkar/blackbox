import { describe, expect, test } from "bun:test";
import { checkSelfLock } from "../src/locks.ts";
import type { OrderRequest } from "../src/trading.ts";

const order = { id: "1", idempotencyKey: "1", accountId: "a", market: "BTC_USDC", side: "long", kind: "market", quantity: 1n, leverage: 10n } as OrderRequest;

describe("Self-Lock Contracts", () => {
  test("blocks orders during a cooldown", () => {
    expect(checkSelfLock({ lockedUntil: 100, consecutiveLosses: 0 }, order, 99)).toBe("self_lock_active");
  });
  test("blocks leverage above the user cap", () => {
    expect(checkSelfLock({ maxLeverage: 5n, consecutiveLosses: 0 }, order, 100)).toBe("self_lock_max_leverage");
  });
  test("blocks after the consecutive-loss limit", () => {
    expect(checkSelfLock({ maxConsecutiveLosses: 3, consecutiveLosses: 3 }, order, 100)).toBe("self_lock_loss_limit");
  });
});
