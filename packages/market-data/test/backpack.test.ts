import { describe, expect, test } from "bun:test";
import { BackpackMarketData, normalizePriceTick } from "../src/index.ts";

describe("market data", () => {
  test("normalizes validated price ticks", () => {
    expect(normalizePriceTick({ market: "BTC_USDC", markPrice: "10000.25", provider: "fixture", observedAt: 1, sequence: 2 })).toEqual({ type: "price.tick", market: "BTC_USDC", markPrice: "10000.25", provider: "fixture", observedAt: 1, sequence: 2 });
  });

  test("reads the public Backpack ticker", async () => {
    const client = new BackpackMarketData({ fetcher: async () => new Response(JSON.stringify({ symbol: "BTC_USDC", lastPrice: "10001.50" }), { status: 200 }), now: () => 10 });
    expect(await client.latest()).toEqual({ type: "price.tick", market: "BTC_USDC", markPrice: "10001.50", provider: "backpack", observedAt: 10, sequence: 1 });
  });

  test("converts WebSocket trade messages to ticks", async () => {
    let handler: ((message: MessageEvent) => void) | undefined;
    const socket = { onopen: null, onerror: null, onmessage: null, send: () => undefined, close: () => undefined } as unknown as WebSocket;
    const client = new BackpackMarketData({ socketFactory: () => { handler = (message) => socket.onmessage?.(message); queueMicrotask(() => socket.onopen?.(new Event("open"))); return socket; }, now: () => 20 });
    const ticks: unknown[] = [];
    await client.connect((tick) => ticks.push(tick));
    handler?.({ data: JSON.stringify({ stream: "trade.BTC_USDC", data: { symbol: "BTC_USDC", price: "10002" } }) } as MessageEvent);
    expect(ticks[0]).toEqual({ type: "price.tick", market: "BTC_USDC", markPrice: "10002", provider: "backpack", observedAt: 20, sequence: 1 });
  });
});
