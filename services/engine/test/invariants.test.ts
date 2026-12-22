import { describe, expect, test } from "bun:test";
import { emptyAccount, Money } from "@blackbox/domain";
import { TradingEngine } from "../src/engine.ts";

const money = (value: string) => Money.fromDecimal(value);
const baseOrder = { id: "order", idempotencyKey: "key", accountId: "account", market: "BTC_USDC", side: "long" as const, kind: "market" as const, quantity: 1n, leverage: 5n };

describe("trading invariants", () => {
  test("long and short have equal and opposite P&L", () => {
    const engine = new TradingEngine();
    const initial = emptyAccount("account", money("10000"));
    const long = engine.applyOrder(initial, { ...baseOrder, side: "long" }, money("10000"), 1);
    const short = engine.applyOrder(initial, { ...baseOrder, id: "short", idempotencyKey: "short", side: "short" }, money("10000"), 1);
    const longClosed = engine.close(long.state, money("11000"), 2);
    const shortClosed = engine.close(short.state, money("11000"), 2);
    expect(longClosed.state.realizedPnl.toString()).toBe("1000");
    expect(shortClosed.state.realizedPnl.toString()).toBe("-1000");
  });

  test("a rejected order never changes balance or position", () => {
    const engine = new TradingEngine(10n);
    const initial = emptyAccount("account", money("10000"));
    const result = engine.applyOrder(initial, { ...baseOrder, leverage: 11n }, money("10000"), 1);
    expect(result.state.balance.toString()).toBe(initial.balance.toString());
    expect(result.state.position).toBeUndefined();
  });
});
