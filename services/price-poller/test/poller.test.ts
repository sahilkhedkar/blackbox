import { describe, expect, test } from "bun:test";
import { PricePoller } from "../src/poller.ts";

describe("PricePoller", () => {
  test("publishes provider ticks to the prices stream", async () => {
    const published: unknown[] = [];
    const provider = { connect: async (onTick: (tick: unknown) => void) => { await onTick({ type: "price.tick", market: "BTC_USDC" }); }, close: () => undefined };
    const streams = { publish: async (_stream: string, message: unknown) => { published.push(message); return "1-0"; } };
    const poller = new PricePoller(provider as never, streams as never);
    await poller.start();
    expect(published.length).toBe(1);
  });
});
