export type PriceTick = {
  type: "price.tick"; market: string; markPrice: string; provider: string; observedAt: number; sequence: number;
};
export type OrderCommand = {
  type: "order.market"; orderId: string; idempotencyKey: string; accountId: string; market: string;
  side: "long" | "short"; quantity: string; leverage: string; stopLoss?: string; takeProfit?: string; requestedAt: number;
};
export type StreamMessage = PriceTick | OrderCommand;
