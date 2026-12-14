import { ledgerEntries } from "./schema.ts";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type * as schema from "./schema.ts";

export type LedgerDirection = "debit" | "credit";

export interface LedgerEntryInput {
  id: string;
  transactionId: string;
  accountId: string;
  asset: string;
  amount: bigint;
  direction: LedgerDirection;
  reason: string;
}

export interface LedgerTransaction {
  id: string;
  entries: LedgerEntryInput[];
}

export function minorUnitsToDecimal(amount: bigint): string {
  const sign = amount < 0n ? "-" : "";
  const absolute = amount < 0n ? -amount : amount;
  const whole = absolute / 1_000_000n;
  const fraction = (absolute % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return `${sign}${whole}${fraction ? `.${fraction}` : ""}`;
}

export function assertBalanced(transaction: LedgerTransaction): void {
  if (transaction.entries.length < 2) throw new Error("ledger_transaction_requires_two_entries");
  let debits = 0n;
  let credits = 0n;
  for (const entry of transaction.entries) {
    if (entry.amount <= 0n) throw new Error("ledger_amount_must_be_positive");
    if (entry.transactionId !== transaction.id) throw new Error("ledger_transaction_id_mismatch");
    if (entry.direction === "debit") debits += entry.amount;
    else credits += entry.amount;
  }
  if (debits !== credits) throw new Error("ledger_transaction_unbalanced");
}

export function accountDelta(entries: LedgerEntryInput[], accountId: string, asset: string): bigint {
  return entries.reduce((total, entry) => {
    if (entry.accountId !== accountId || entry.asset !== asset) return total;
    return total + (entry.direction === "debit" ? entry.amount : -entry.amount);
  }, 0n);
}

export async function persistLedgerTransaction(
  db: PostgresJsDatabase<typeof schema>,
  transaction: LedgerTransaction
): Promise<void> {
  assertBalanced(transaction);
  await db.transaction(async (connection) => {
    await connection.insert(ledgerEntries).values(transaction.entries.map((entry) => ({
      id: entry.id,
      transactionId: entry.transactionId,
      accountId: entry.accountId,
      asset: entry.asset,
      amount: minorUnitsToDecimal(entry.amount),
      direction: entry.direction,
      reason: entry.reason
    })));
  });
}
