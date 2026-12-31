import { Money, emptyAccount } from "@blackbox/domain";
import { TradingEngine } from "@blackbox/engine";
import type { AccountState, OrderRequest, Side } from "@blackbox/domain";

export interface ApiOrderInput { market: string; side: Side; quantity: string; leverage: string; stopLoss?: string; takeProfit?: string; }
export interface ApiOrderResult { accepted: boolean; reason?: string; orderId: string; state: AccountState; }

export class PaperTradingService {
  private readonly engine = new TradingEngine();
  private readonly accounts = new Map<string, AccountState>();
  private readonly prices = new Map<string, Money>();
  private readonly orders = new Map<string, ApiOrderResult>();

  constructor(initialBalance = "10000") { this.initialBalance = Money.fromDecimal(initialBalance); }
  private readonly initialBalance: Money;

  setPrice(market: string, price: string): void { this.prices.set(market, Money.fromDecimal(price)); }
  getPrice(market: string): Money | undefined { return this.prices.get(market); }
  getState(accountId: string): AccountState { return this.accounts.get(accountId) ?? emptyAccount(accountId, this.initialBalance); }
  getOrders(accountId: string): ApiOrderResult[] { return [...this.orders.values()].filter((order) => order.state.accountId === accountId); }
  getPosition(accountId: string) { return this.getState(accountId).position; }

  submitOrder(accountId: string, idempotencyKey: string, input: ApiOrderInput, now = Date.now()): ApiOrderResult {
    const existing = this.orders.get(`${accountId}:${idempotencyKey}`);
    if (existing) return existing;
    const price = this.prices.get(input.market);
    if (!price) return { accepted: false, reason: "market_price_unavailable", orderId: "", state: this.getState(accountId) };
    const order: OrderRequest = {
      id: crypto.randomUUID(), idempotencyKey, accountId, market: input.market, side: input.side, kind: "market",
      quantity: BigInt(input.quantity), leverage: BigInt(input.leverage),
      ...(input.stopLoss === undefined ? {} : { stopLoss: Money.fromDecimal(input.stopLoss) }),
      ...(input.takeProfit === undefined ? {} : { takeProfit: Money.fromDecimal(input.takeProfit) })
    };
    const result = this.engine.applyOrder(this.getState(accountId), order, price, now);
    const accepted = result.events.some((event) => event.type === "order.accepted");
    const output = { accepted, ...(accepted ? {} : { reason: result.events.find((event) => event.type === "order.rejected")?.reason ?? "order_rejected" }), orderId: order.id, state: result.state };
    this.accounts.set(accountId, result.state);
    this.orders.set(`${accountId}:${idempotencyKey}`, output);
    return output;
  }

  closePosition(accountId: string, now = Date.now()): { closed: boolean; reason?: string; state: AccountState } {
    const state = this.getState(accountId);
    if (!state.position) return { closed: false, reason: "position_not_found", state };
    const price = this.prices.get(state.position.market);
    if (!price) return { closed: false, reason: "market_price_unavailable", state };
    const result = this.engine.close(state, price, now);
    this.accounts.set(accountId, result.state);
    return { closed: true, state: result.state };
  }
}
