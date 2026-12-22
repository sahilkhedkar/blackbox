import type { AccountState, EngineEvent } from "./trading.ts";

export function reduceEngineEvent(state: AccountState, event: EngineEvent): AccountState {
  if (event.type === "order.rejected") return state;
  if (event.type === "order.accepted") {
    return {
      ...state,
      lastPrice: event.price,
      processedIdempotencyKeys: new Set(state.processedIdempotencyKeys).add(event.idempotencyKey)
    };
  }
  if (event.type === "position.opened") {
    return {
      ...state,
      balance: state.balance.subtract(event.position.margin),
      position: event.position,
      lastPrice: event.position.entryPrice
    };
  }
  if (event.type === "price.updated") return { ...state, lastPrice: event.price };
  const { position: _position, ...withoutPosition } = state;
  return {
    ...withoutPosition,
    balance: state.balance.add(event.margin).add(event.pnl),
    lastPrice: event.price,
    realizedPnl: state.realizedPnl.add(event.pnl)
  };
}

export function reduceEngineEvents(initial: AccountState, events: EngineEvent[]): AccountState {
  return events.reduce(reduceEngineEvent, initial);
}
