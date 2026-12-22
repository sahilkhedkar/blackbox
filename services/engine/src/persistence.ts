import { Money, reduceEngineEvents } from "@blackbox/domain";
import type { AccountState, EngineEvent, EngineResult, OrderRequest } from "@blackbox/domain";
import { hashEvent, verifyEvent } from "@blackbox/db";
import type { EventEnvelope } from "@blackbox/db";
import type { LedgerTransaction } from "@blackbox/db";

type EncodedObject = { __blackbox: "money" | "bigint" | "set"; value: unknown };

function encode(value: unknown): unknown {
  if (value instanceof Money) return { __blackbox: "money", value: value.minor.toString() } satisfies EncodedObject;
  if (typeof value === "bigint") return { __blackbox: "bigint", value: value.toString() } satisfies EncodedObject;
  if (value instanceof Set) return { __blackbox: "set", value: [...value].map(encode) } satisfies EncodedObject;
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)]));
  return value;
}

function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode);
  if (value && typeof value === "object") {
    const object = value as Partial<EncodedObject> & Record<string, unknown>;
    if (object.__blackbox === "money") return Money.fromMinor(BigInt(object.value as string));
    if (object.__blackbox === "bigint") return BigInt(object.value as string);
    if (object.__blackbox === "set") return new Set((object.value as unknown[]).map(decode));
    return Object.fromEntries(Object.entries(object).map(([key, item]) => [key, decode(item)]));
  }
  return value;
}

function statePayload(state: AccountState): unknown {
  return encode(state);
}

function decodeState(value: unknown): AccountState {
  return decode(value) as AccountState;
}

async function sha256(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(encode(value)));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export interface EnginePersistenceStore {
  latestSequence(market: string): Promise<number>;
  latestHash(market: string): Promise<string | undefined>;
  persistTransition(input: { market: string; accountId: string; events: EventEnvelope<unknown>[]; ledger?: LedgerTransaction; snapshot?: { market: string; accountId: string; sequence: number; state: unknown; stateHash: string } }): Promise<void>;
  loadSnapshot(market: string, accountId: string): Promise<{ sequence: number; state: unknown } | undefined>;
  loadEvents(market: string, afterSequence: number): Promise<EventEnvelope<unknown>[]>;
}

function transitionLedger(previous: AccountState, next: AccountState, orderId: string | undefined): LedgerTransaction | undefined {
  const delta = next.balance.minor - previous.balance.minor;
  if (delta === 0n) return undefined;
  const amount = delta < 0n ? -delta : delta;
  const transactionId = `ledger:${orderId ?? `transition:${next.accountId}:${next.lastPrice?.toString() ?? "unknown"}`}`;
  const user = { id: `${transactionId}:user`, transactionId, accountId: next.accountId, asset: "USDC", amount, direction: delta > 0n ? "debit" as const : "credit" as const, reason: "engine_balance_change" };
  const system = { id: `${transactionId}:system`, transactionId, accountId: "system", asset: "USDC", amount, direction: delta > 0n ? "credit" as const : "debit" as const, reason: "engine_balance_change" };
  return { id: transactionId, entries: [user, system] };
}

export class PersistentEngine {
  constructor(private readonly store: EnginePersistenceStore, private readonly snapshotEvery = 1) {}

  async persistResult(market: string, previous: AccountState, result: EngineResult): Promise<void> {
    const firstSequence = (await this.store.latestSequence(market)) + 1;
    let previousHash = await this.store.latestHash(market);
    const envelopes: EventEnvelope<unknown>[] = [];
    for (const [index, event] of result.events.entries()) {
      const unsigned = {
        id: `${market}:${firstSequence + index}`,
        version: 1 as const,
        sequence: firstSequence + index,
        market,
        type: event.type,
        occurredAt: event.at,
        payload: encode(event),
        ...(previousHash === undefined ? {} : { previousHash })
      };
      const envelope = { ...unsigned, hash: await hashEvent(unsigned) };
      envelopes.push(envelope);
      previousHash = envelope.hash;
    }
    const snapshot = envelopes.length > 0 && this.snapshotEvery > 0 && envelopes.at(-1)!.sequence % this.snapshotEvery === 0
      ? { market, accountId: result.state.accountId, sequence: envelopes.at(-1)!.sequence, state: statePayload(result.state), stateHash: await sha256(result.state) }
      : undefined;
    const ledger = transitionLedger(previous, result.state, envelopes[0]?.id);
    const transition = { market, accountId: result.state.accountId, events: envelopes, ...(ledger === undefined ? {} : { ledger }), ...(snapshot === undefined ? {} : { snapshot }) };
    await this.store.persistTransition(transition);
  }

  async restore(market: string, accountId: string, initial: AccountState): Promise<AccountState> {
    const snapshot = await this.store.loadSnapshot(market, accountId);
    const state = snapshot ? decodeState(snapshot.state) : initial;
    const events = await this.store.loadEvents(market, snapshot?.sequence ?? 0);
    for (const event of events) {
      if (!(await verifyEvent(event))) throw new Error(`event_integrity_failure:${event.id}`);
    }
    const decoded = events.map((event) => decode(event.payload) as EngineEvent);
    return reduceEngineEvents(state, decoded);
  }

  async applyOrder(market: string, state: AccountState, order: OrderRequest, price: Money, at: number, engine: { applyOrder(state: AccountState, order: OrderRequest, price: Money, at: number): EngineResult }): Promise<EngineResult> {
    const result = engine.applyOrder(state, order, price, at);
    await this.persistResult(market, state, result);
    return result;
  }

  async applyPrice(market: string, state: AccountState, price: Money, at: number, engine: { applyPrice(state: AccountState, price: Money, at: number): EngineResult }): Promise<EngineResult> {
    const result = engine.applyPrice(state, price, at);
    await this.persistResult(market, state, result);
    return result;
  }
}
