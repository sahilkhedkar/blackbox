import { describe, expect, test } from "bun:test";
import { emptyAccount, Money } from "@blackbox/domain";
import { TradingEngine } from "../src/engine.ts";
const price = (value: string) => Money.fromDecimal(value);
const order = (overrides: Partial<Parameters<TradingEngine["applyOrder"]>[1]> = {}) => ({ id: "order-1", idempotencyKey: "idem-1", accountId: "account-1", market: "BTC_USDC", side: "long" as const, kind: "market" as const, quantity: 1n, leverage: 5n, ...overrides });
describe("TradingEngine", () => {
  test("opens a leveraged position and reserves margin", () => {
    const result = new TradingEngine().applyOrder(emptyAccount("account-1", price("10000")), order(), price("10000"), 1);
    expect(result.events.map((event) => event.type)).toEqual(["order.accepted", "position.opened"]);
    expect(result.state.balance.toString()).toBe("8000");
  });
  test("is idempotent for a repeated command", () => {
    const engine = new TradingEngine();
    const first = engine.applyOrder(emptyAccount("account-1", price("10000")), order(), price("10000"), 1);
    const second = engine.applyOrder(first.state, order(), price("11000"), 2);
    expect(second.events).toHaveLength(0);
    expect(second.state.position?.entryPrice.toString()).toBe("10000");
  });
  test("closes at a stop loss and records realized loss", () => {
    const engine = new TradingEngine();
    const opened = engine.applyOrder(emptyAccount("account-1", price("10000")), order({ stopLoss: price("9000") }), price("10000"), 1);
    const closed = engine.applyPrice(opened.state, price("9000"), 2);
    expect(closed.events.find((event) => event.type === "position.closed")?.type).toBe("position.closed");
    expect(closed.state.position).toBeUndefined();
    expect(closed.state.realizedPnl.toString()).toBe("-1000");
    expect(closed.state.balance.toString()).toBe("9000");
  });
  test("rejects an order that exceeds the leverage cap", () => {
    const result = new TradingEngine(20n).applyOrder(emptyAccount("account-1", price("10000")), order({ leverage: 21n }), price("10000"), 1);
    expect(result.events[0]).toMatchObject({ type: "order.rejected", reason: "invalid_leverage" });
  });
  test("enforces the account self-lock before reserving margin", () => {
    const locked = { ...emptyAccount("account-1", price("10000")), selfLock: { maxLeverage: 5n, consecutiveLosses: 0 } };
    const result = new TradingEngine().applyOrder(locked, order({ leverage: 10n }), price("10000"), 1);
    expect(result.events[0]).toMatchObject({ type: "order.rejected", reason: "self_lock_max_leverage" });
    expect(result.state.balance.toString()).toBe("10000");
  });
  test("liquidates when loss consumes reserved margin", () => {
    const engine = new TradingEngine();
    const opened = engine.applyOrder(emptyAccount("account-1", price("10000")), order(), price("10000"), 1);
    const liquidated = engine.applyPrice(opened.state, price("8000"), 2);
    expect(liquidated.events.find((event) => event.type === "position.closed")).toMatchObject({ type: "position.closed", reason: "liquidation" });
    expect(liquidated.state.position).toBeUndefined();
    expect(liquidated.state.balance.toString()).toBe("8000");
  });
});
