import { Money, ZERO } from "./money.ts";
import type { SelfLockState } from "./locks.ts";

export type Side = "long" | "short";
export type OrderKind = "market";
export interface OrderRequest {
  id: string; idempotencyKey: string; accountId: string; market: string; side: Side; kind: OrderKind;
  quantity: bigint; leverage: bigint; stopLoss?: Money; takeProfit?: Money;
}
export interface Position {
  id: string; accountId: string; market: string; side: Side; quantity: bigint;
  entryPrice: Money; leverage: bigint; margin: Money; stopLoss?: Money; takeProfit?: Money;
}
export interface AccountState {
  accountId: string; balance: Money; position?: Position; lastPrice?: Money;
  realizedPnl: Money; processedIdempotencyKeys: Set<string>; selfLock?: SelfLockState;
}
export type EngineEvent =
  | { type: "order.accepted"; orderId: string; idempotencyKey: string; accountId: string; at: number; price: Money }
  | { type: "position.opened"; position: Position; at: number }
  | { type: "position.closed"; positionId: string; accountId: string; price: Money; pnl: Money; margin: Money; reason: "manual" | "stop_loss" | "take_profit" | "liquidation"; at: number }
  | { type: "price.updated"; accountId: string; price: Money; at: number }
  | { type: "order.rejected"; orderId: string; accountId: string; reason: string; at: number };
export interface EngineResult { state: AccountState; events: EngineEvent[]; }
export function emptyAccount(accountId: string, balance: Money): AccountState {
  return { accountId, balance, realizedPnl: ZERO, processedIdempotencyKeys: new Set() };
}
