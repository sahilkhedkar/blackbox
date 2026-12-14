import { Money } from "@blackbox/domain";
import type { AccountState, EngineEvent, EngineResult, OrderRequest, Position } from "@blackbox/domain";

export class TradingEngine {
  constructor(private readonly maxLeverage: bigint = 100n) {}
  applyOrder(state: AccountState, order: OrderRequest, markPrice: Money, at: number): EngineResult {
    const reject = (reason: string): EngineResult => ({ state, events: [{ type: "order.rejected", orderId: order.id, accountId: order.accountId, reason, at }] });
    if (state.accountId !== order.accountId) return reject("account_mismatch");
    if (state.processedIdempotencyKeys.has(order.idempotencyKey)) return { state, events: [] };
    if (order.quantity <= 0n) return reject("quantity_must_be_positive");
    if (order.leverage < 1n || order.leverage > this.maxLeverage) return reject("invalid_leverage");
    if (state.position) return reject("position_already_open");
    const margin = Money.fromMinor((markPrice.minor * order.quantity) / order.leverage);
    if (state.balance.compare(margin) < 0) return reject("insufficient_margin");
    const position: Position = { id: order.id, accountId: order.accountId, market: order.market, side: order.side, quantity: order.quantity, entryPrice: markPrice, leverage: order.leverage, margin, ...(order.stopLoss === undefined ? {} : { stopLoss: order.stopLoss }), ...(order.takeProfit === undefined ? {} : { takeProfit: order.takeProfit }) };
    const next: AccountState = { ...state, balance: state.balance.subtract(margin), position, lastPrice: markPrice, processedIdempotencyKeys: new Set(state.processedIdempotencyKeys).add(order.idempotencyKey) };
    return { state: next, events: [{ type: "order.accepted", orderId: order.id, accountId: order.accountId, at, price: markPrice }, { type: "position.opened", position, at }] };
  }
  applyPrice(state: AccountState, price: Money, at: number): EngineResult {
    if (!state.position) return { state: { ...state, lastPrice: price }, events: [] };
    const position = state.position;
    const stop = position.stopLoss !== undefined && (position.side === "long" ? price.compare(position.stopLoss) <= 0 : price.compare(position.stopLoss) >= 0);
    const target = position.takeProfit !== undefined && (position.side === "long" ? price.compare(position.takeProfit) >= 0 : price.compare(position.takeProfit) <= 0);
    const pnl = Money.fromMinor((position.side === "long" ? price.minor - position.entryPrice.minor : position.entryPrice.minor - price.minor) * position.quantity);
    const liquidation = position.margin.add(pnl).isNegative() || position.margin.add(pnl).isZero();
    if (!stop && !target && !liquidation) return { state: { ...state, lastPrice: price }, events: [] };
    const reason = liquidation ? "liquidation" : stop ? "stop_loss" : "take_profit";
    const { position: _position, ...withoutPosition } = state;
    const next: AccountState = { ...withoutPosition, balance: state.balance.add(position.margin).add(pnl), lastPrice: price, realizedPnl: state.realizedPnl.add(pnl) };
    return { state: next, events: [{ type: "position.closed", positionId: position.id, accountId: position.accountId, price, pnl, reason, at }] };
  }
  close(state: AccountState, price: Money, at: number): EngineResult {
    if (!state.position) return { state, events: [] };
    const position = state.position;
    const pnl = Money.fromMinor((position.side === "long" ? price.minor - position.entryPrice.minor : position.entryPrice.minor - price.minor) * position.quantity);
    const { position: _position, ...withoutPosition } = state;
    const next = { ...withoutPosition, balance: state.balance.add(position.margin).add(pnl), lastPrice: price, realizedPnl: state.realizedPnl.add(pnl) };
    return { state: next, events: [{ type: "position.closed", positionId: position.id, accountId: position.accountId, price, pnl, reason: "manual", at }] };
  }
}
