import { bigint, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const orders = pgTable("orders", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().references(() => accounts.id),
  market: text("market").notNull(),
  side: text("side").notNull(),
  quantity: numeric("quantity", { precision: 30, scale: 0 }).notNull(),
  leverage: numeric("leverage", { precision: 10, scale: 0 }).notNull(),
  status: text("status").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, (table) => [unique("orders_account_idempotency_key").on(table.accountId, table.idempotencyKey)]);

export const positions = pgTable("positions", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull().references(() => accounts.id),
  orderId: text("order_id").notNull().references(() => orders.id),
  market: text("market").notNull(),
  side: text("side").notNull(),
  quantity: numeric("quantity", { precision: 30, scale: 0 }).notNull(),
  entryPrice: numeric("entry_price", { precision: 30, scale: 6 }).notNull(),
  margin: numeric("margin", { precision: 30, scale: 6 }).notNull(),
  status: text("status").notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true })
});

export const ledgerEntries = pgTable("ledger_entries", {
  id: text("id").primaryKey(),
  transactionId: text("transaction_id").notNull(),
  accountId: text("account_id").notNull().references(() => accounts.id),
  asset: text("asset").notNull(),
  amount: numeric("amount", { precision: 30, scale: 6 }).notNull(),
  direction: text("direction").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const engineEvents = pgTable("engine_events", {
  id: text("id").primaryKey(),
  sequence: bigint("sequence", { mode: "number" }).notNull(),
  market: text("market").notNull(),
  eventType: text("event_type").notNull(),
  payload: jsonb("payload").notNull(),
  previousHash: text("previous_hash"),
  eventHash: text("event_hash").notNull().unique(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull()
}, (table) => [unique("engine_events_market_sequence").on(table.market, table.sequence)]);

export const engineSnapshots = pgTable("engine_snapshots", {
  market: text("market").notNull(),
  accountId: text("account_id").notNull(),
  sequence: bigint("sequence", { mode: "number" }).notNull(),
  state: jsonb("state").notNull(),
  stateHash: text("state_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, (table) => [primaryKey({ columns: [table.market, table.accountId] })]);

export const selfLockRules = pgTable("self_lock_rules", {
  accountId: text("account_id").primaryKey().references(() => accounts.id),
  maxLeverage: numeric("max_leverage", { precision: 10, scale: 0 }),
  maxConsecutiveLosses: integer("max_consecutive_losses"),
  consecutiveLosses: integer("consecutive_losses").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

export const priceTicks = pgTable("price_ticks", {
  market: text("market").notNull(),
  observedAt: timestamp("observed_at", { withTimezone: true }).notNull(),
  sequence: bigint("sequence", { mode: "number" }).notNull(),
  provider: text("provider").notNull(),
  markPrice: numeric("mark_price", { precision: 30, scale: 6 }).notNull()
}, (table) => [primaryKey({ columns: [table.market, table.observedAt, table.sequence] })]);
