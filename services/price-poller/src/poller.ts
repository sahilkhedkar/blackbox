import type { MarketDataProvider } from "@blackbox/market-data";
import { RedisStreams, STREAMS } from "@blackbox/messaging";

export class PricePoller {
  constructor(private readonly provider: MarketDataProvider, private readonly streams: RedisStreams) {}

  async start(): Promise<void> {
    await this.provider.connect(async (tick) => {
      await this.streams.publish(STREAMS.prices, tick);
    });
  }

  stop(): void { this.provider.close(); }
}
