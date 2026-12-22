import { and, asc, desc, eq, gt } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema.ts";
import { engineEvents, engineSnapshots } from "./schema.ts";
import { assertBalanced, minorUnitsToDecimal, type LedgerTransaction } from "./ledger.ts";
import type { EventEnvelope } from "./events.ts";

export interface StoredSnapshot {
  market: string;
  accountId: string;
  sequence: number;
  state: unknown;
  stateHash: string;
}

export interface TransitionPersistence {
  market: string;
  accountId: string;
  events: EventEnvelope<unknown>[];
  ledger?: LedgerTransaction;
  snapshot?: StoredSnapshot;
}

export class PostgresEngineStore {
  constructor(private readonly db: PostgresJsDatabase<typeof schema>) {}

  async persistTransition(transition: TransitionPersistence): Promise<void> {
    if (transition.ledger) assertBalanced(transition.ledger);
    await this.db.transaction(async (tx) => {
      if (transition.ledger) {
        await tx.insert(schema.ledgerEntries).values(transition.ledger.entries.map((entry) => ({
          id: entry.id,
          transactionId: entry.transactionId,
          accountId: entry.accountId,
          asset: entry.asset,
          amount: minorUnitsToDecimal(entry.amount),
          direction: entry.direction,
          reason: entry.reason
        })));
      }
      if (transition.events.length > 0) {
        await tx.insert(engineEvents).values(transition.events.map((event) => ({
          id: event.id,
          sequence: event.sequence,
          market: event.market,
          eventType: event.type,
          payload: event.payload,
          ...(event.previousHash === undefined ? {} : { previousHash: event.previousHash }),
          eventHash: event.hash,
          occurredAt: new Date(event.occurredAt)
        })));
      }
      if (transition.snapshot) {
        await tx.insert(engineSnapshots).values({
          market: transition.snapshot.market,
          accountId: transition.snapshot.accountId,
          sequence: transition.snapshot.sequence,
          state: transition.snapshot.state,
          stateHash: transition.snapshot.stateHash
        }).onConflictDoUpdate({
          target: [engineSnapshots.market, engineSnapshots.accountId],
          set: {
            sequence: transition.snapshot.sequence,
            state: transition.snapshot.state,
            stateHash: transition.snapshot.stateHash,
            createdAt: new Date()
          }
        });
      }
    });
  }

  async latestSequence(market: string): Promise<number> {
    const [row] = await this.db.select({ sequence: engineEvents.sequence }).from(engineEvents).where(eq(engineEvents.market, market)).orderBy(desc(engineEvents.sequence)).limit(1);
    return row?.sequence ?? 0;
  }

  async latestHash(market: string): Promise<string | undefined> {
    const [row] = await this.db.select({ eventHash: engineEvents.eventHash }).from(engineEvents).where(eq(engineEvents.market, market)).orderBy(desc(engineEvents.sequence)).limit(1);
    return row?.eventHash;
  }

  async loadSnapshot(market: string, accountId: string): Promise<StoredSnapshot | undefined> {
    const [row] = await this.db.select().from(engineSnapshots).where(and(eq(engineSnapshots.market, market), eq(engineSnapshots.accountId, accountId))).limit(1);
    if (!row) return undefined;
    return { market: row.market, accountId: row.accountId, sequence: row.sequence, state: row.state, stateHash: row.stateHash };
  }

  async loadEvents(market: string, afterSequence: number): Promise<EventEnvelope<unknown>[]> {
    const rows = await this.db.select().from(engineEvents).where(and(eq(engineEvents.market, market), gt(engineEvents.sequence, afterSequence))).orderBy(asc(engineEvents.sequence));
    return rows.map((row) => ({
      id: row.id,
      version: 1 as const,
      sequence: row.sequence,
      market: row.market,
      type: row.eventType,
      occurredAt: row.occurredAt.getTime(),
      payload: row.payload,
      ...(row.previousHash === null ? {} : { previousHash: row.previousHash }),
      hash: row.eventHash
    }));
  }
}
