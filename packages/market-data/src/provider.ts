import type { PriceTick } from "@blackbox/contracts";

export interface MarketDataProvider {
  readonly name: string;
  connect(onTick: (tick: PriceTick) => void, onError?: (error: Error) => void): Promise<void>;
  close(): void;
}

export interface PriceTickInput {
  market: string;
  markPrice: string;
  provider: string;
  observedAt?: number;
  sequence?: number;
}

export function normalizePriceTick(input: PriceTickInput): PriceTick {
  if (!/^[A-Z0-9]+_[A-Z0-9]+(?:_PERP)?$/.test(input.market)) throw new Error("invalid_market_symbol");
  if (!/^\d+(\.\d+)?$/.test(input.markPrice) || Number(input.markPrice) <= 0) throw new Error("invalid_mark_price");
  return {
    type: "price.tick",
    market: input.market,
    markPrice: input.markPrice,
    provider: input.provider,
    observedAt: input.observedAt ?? Date.now(),
    sequence: input.sequence ?? 0
  };
}
