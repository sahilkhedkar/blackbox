import { describe, expect, test } from "bun:test";
import { emptyAccount, Money } from "@blackbox/domain";
import { assertBalanced } from "@blackbox/db";
import type { EventEnvelope, LedgerTransaction } from "@blackbox/db";
import { PersistentEngine } from "../src/persistence.ts";
import { TradingEngine } from "../src/engine.ts";

class MemoryStore {
  events: EventEnvelope<unknown>[] = [];
  snapshot?: { sequence: number; state: unknown };
  ledger: LedgerTransaction[] = [];
  async latestSequence(): Promise<number> { return this.events.at(-1)?.sequence ?? 0; }
  async latestHash(): Promise<string | undefined> { return this.events.at(-1)?.hash; }
  async persistTransition(input: { events: EventEnvelope<unknown>[]; ledger?: LedgerTransaction; snapshot?: { sequence: number; state: unknown } }): Promise<void> {
    if (input.ledger) { assertBalanced(input.ledger); this.ledger.push(input.ledger); }
    this.events.push(...input.events);
    if (input.snapshot) this.snapshot = input.snapshot;
  }
  async loadSnapshot(): Promise<{ sequence: number; state: unknown } | undefined> { return this.snapshot; }
  async loadEvents(_market: string, afterSequence: number): Promise<EventEnvelope<unknown>[]> { return this.events.filter((event) => event.sequence > afterSequence); }
}

const price = (value: string) => Money.fromDecimal(value);
const order = { id: "order-1", idempotencyKey: "idem-1", accountId: "account-1", market: "BTC_USDC", side: "long" as const, kind: "market" as const, quantity: 1n, leverage: 5n, stopLoss: price("9000") };

describe("persistent engine", () => {
  test("persists transitions and restores the same state by replaying events", async () => {
    const store = new MemoryStore();
    const persistent = new PersistentEngine(store, 100);
    const engine = new TradingEngine();
    const initial = emptyAccount("account-1", price("10000"));
    const opened = await persistent.applyOrder("BTC_USDC", initial, order, price("10000"), 1, engine);
    const closed = await persistent.applyPrice("BTC_USDC", opened.state, price("9000"), 2, engine);
    const restored = await persistent.restore("BTC_USDC", "account-1", initial);
    expect(restored.balance.toString()).toBe(closed.state.balance.toString());
    expect(restored.realizedPnl.toString()).toBe(closed.state.realizedPnl.toString());
    expect(restored.position).toBeUndefined();
    expect(store.ledger.length).toBe(2);
  });

  test("rejects a tampered persisted event", async () => {
    const store = new MemoryStore();
    const persistent = new PersistentEngine(store, 100);
    const initial = emptyAccount("account-1", price("10000"));
    await persistent.applyOrder("BTC_USDC", initial, order, price("10000"), 1, new TradingEngine());
    const event = store.events.find((item) => item.type === "position.opened");
    if (!event) throw new Error("missing persisted position event");
    event.payload = { ...(event.payload as Record<string, unknown>), at: 999 } satisfies Record<string, unknown>;
    let failed = false;
    try {
      await persistent.restore("BTC_USDC", "account-1", initial);
    } catch (error) {
      failed = error instanceof Error && error.message.startsWith("event_integrity_failure");
    }
    expect(failed).toBe(true);
  });
});
