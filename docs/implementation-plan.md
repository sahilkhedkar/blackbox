# Blackbox Implementation Plan

For the product explanation and intended user experience, see the [product document](./product.md). For service boundaries and data flow, see the [architecture overview](./architecture.md).

## 1. Product definition

Blackbox is a virtual-money trading simulator that explains why a trade won or lost. It combines a leveraged paper-trading engine with a black-box recorder for replay, auditability, and behavior-based risk controls.

The first release focuses on one market, BTC/USDC, and supports:

- Virtual balances
- Long and short market positions
- Leverage
- Stop-loss and take-profit
- Mark-price liquidation
- Event recording
- Deterministic replay foundations
- Personal trading limits

Blackbox is not a real-money exchange. It does not custody funds, execute real orders, or provide guaranteed financial predictions.

## 2. Technical principles

### Deterministic engine

The trading engine must not read the system clock, use random numbers, call a database, or call a network service. Time, prices, and commands arrive as explicit events.

The same initial state and event sequence must always produce the same result.

### Exact money

Money, prices, quantities, margin, and P&L use fixed precision and `bigint`-based arithmetic. JavaScript floating-point values must not be used for financial calculations.

### Double-entry ledger

Every balance change is represented by balanced debit and credit entries. A transaction is invalid unless total debits equal total credits.

### Event history

Important actions are recorded as versioned events. Events are ordered, replayable, and eventually hash-chained so later modifications can be detected.

### One writer per market

Each market has one logical engine writer. This prevents two consumers from changing the same market state concurrently.

## 3. Repository structure

The planned repository is organized as follows:

```text
apps/web              Next.js trading interface
apps/api              Elysia API and authentication boundary
services/engine       Deterministic trading engine
services/price-poller Backpack market-data adapter
packages/domain       Money, trading, risk, and rule primitives
packages/contracts    Shared API and event contracts
packages/db           Drizzle schema, migrations, and repositories
packages/config       Environment and shared configuration
docs                  Product and implementation documentation
```

The current repository already contains the domain, contracts, engine, and database packages. The web, API, price-poller, and config applications are future work.

## 4. Phase status overview

| Phase | Name | Status |
|---|---|---|
| 0 | Product and technical contracts | Partial/documented |
| 1 | Repository and local infrastructure | Complete |
| 2 | Ledger, persistence, and event model | Complete |
| 3 | Deterministic trading engine | Complete at backend package level |
| 4 | Market data and messaging | Foundation complete; worker hardening remaining |
| 5 | API and authentication | Core API/auth foundation complete |
| 6 | Frontend trading slice | Core dashboard complete; WebSocket hardening remaining |
| 7 | Core differentiators | Self-Lock foundation partial; others planned |
| 8 | Reliability and security | Planned |
| 9 | Pilot release | Planned |

---

## Phase 0 — Product and Technical Contracts

### Goal

Remove ambiguity from product rules before implementation begins.

### Batch 0.1 — Freeze the first-market scope

Define the first supported market as BTC/USDC and document:

- Base and quote asset
- Price precision
- Quantity precision
- Initial virtual balance
- Maximum leverage
- Supported order types
- Fees and slippage assumptions
- Mark-price behavior
- Liquidation behavior

Deliverables:

- Product rules document
- Example trade calculations
- Invalid-order examples

Acceptance criteria:

- Every trading rule has at least one positive and one negative example.
- Product, engine, API, and UI use the same terminology.

### Batch 0.2 — Define event contracts

Define the event names and payloads for:

- Price tick
- Order request
- Order accepted
- Order rejected
- Position opened
- Position updated
- Position closed
- Stop-loss
- Take-profit
- Liquidation
- Ledger transaction
- Snapshot created

Acceptance criteria:

- Events have stable names and versions.
- Required fields are explicit.
- Events can be serialized without losing precision.

### Batch 0.3 — Define safety and legal boundaries

Document that Blackbox:

- Uses virtual money only.
- Does not execute real leveraged trades.
- Does not custody user funds.
- Labels probability features as estimates.
- Does not claim that a hash chain proves the original price source was correct.

---

## Phase 1 — Repository and Local Infrastructure

### Goal

Create a repeatable development environment and shared code foundation.

### Batch 1.1 — Monorepo foundation — Complete

Implemented:

- Bun workspace
- Turborepo configuration
- Shared TypeScript configuration
- Workspace package scripts
- Bun lockfile
- Basic README and environment template

Acceptance criteria:

- `bun install` completes.
- Workspace packages can be type-checked together.
- Tests run from the repository root.

### Batch 1.2 — Local infrastructure — Complete

Implemented Docker Compose services for:

- PostgreSQL with TimescaleDB
- Redis

Included:

- Default development credentials
- Port mappings
- Health checks
- Persistent PostgreSQL volume

Acceptance criteria:

- Developers can start dependencies with `docker compose up -d`.
- PostgreSQL and Redis expose health status.

### Batch 1.3 — Shared primitives — Complete

Implemented:

- Fixed-decimal `Money` class
- `bigint` storage
- Long and short side types
- Order and position types
- Shared account state
- Engine event types
- Self-Lock rule types

Acceptance criteria:

- Money calculations do not use floating-point arithmetic.
- Invalid decimal precision is rejected.
- Values can be serialized and formatted consistently.

---

## Phase 2 — Ledger, Persistence, and Event Model

### Goal

Make balances durable, auditable, and safe to rebuild.

### Batch 2.1 — Database schema — Complete

Implemented with Drizzle schema and SQL migration:

- `users`
- `accounts`
- `orders`
- `positions`
- `ledger_entries`
- `engine_events`
- `engine_snapshots`
- `self_lock_rules`
- `price_ticks`

Constraints include:

- Unique users by email
- Unique idempotency key per account
- Positive ledger amounts
- Market and sequence uniqueness for events
- Event hash uniqueness
- TimescaleDB hypertable setup for price ticks

Acceptance criteria:

- A new database can be created from the migration.
- Schema types match the application contracts.

### Batch 2.2 — Database client and migration runner — Complete

Implemented:

- PostgreSQL client creation
- Drizzle database instance
- `DATABASE_URL` support
- `bun run db:migrate` command

Acceptance criteria:

- Migration can run against local PostgreSQL.
- Database configuration is not hardcoded into application logic.

### Batch 2.3 — Double-entry ledger — Complete at package level

Implemented:

- Ledger entry types
- Positive amount validation
- Transaction ID validation
- Debit/credit balancing
- Account balance delta calculation
- Fixed-decimal conversion for PostgreSQL
- Transactional persistence helper

Acceptance criteria:

- Unbalanced transactions are rejected.
- A persisted transaction writes all entries atomically.
- Every balance-changing operation can reference a transaction ID.

### Batch 2.4 — Event envelope and integrity — Complete at package level

Implemented:

- Event version
- Event ID
- Sequence number
- Market identifier
- Event type
- Occurrence time
- Payload
- Previous hash field
- SHA-256 event hash
- Canonical serialization
- Verification helper

Acceptance criteria:

- Reordering object keys does not change the canonical event meaning.
- Modifying a payload causes verification failure.
- Bigints can be represented safely in event data.

### Batch 2.5 — Engine persistence integration — Complete

Connect the database package to the engine so that:

- Engine transitions are persisted through a single coordinator.
- Ledger entries are generated from balance changes.
- Engine events are appended in sequence with hash chaining.
- Snapshots and events are written atomically with ledger entries.
- Tampered events are rejected during restore.

---

## Phase 3 — Deterministic Trading Engine

### Goal

Implement the complete financial state machine for paper trading.

### Batch 3.1 — Account and market state — Core complete

The engine currently supports:

- Account balance
- Available balance after margin reservation
- Open position
- Entry price
- Position quantity
- Leverage
- Reserved margin
- Last mark price
- Realized P&L

Remaining work:

- Multiple simultaneous positions where product rules allow them
- Explicit unrealized P&L state
- Market-level state rather than only account-level state

### Batch 3.2 — Order execution — Core complete

Implemented:

- Market order acceptance
- Long positions
- Short positions
- Quantity validation
- Leverage validation
- Maximum leverage cap
- Insufficient-margin rejection
- Existing-position rejection
- Idempotency behavior

Remaining work:

- Limit orders
- Partial fills
- Fee calculation
- Slippage calculation
- Order cancellation lifecycle

### Batch 3.3 — Protective rules — Core complete

Implemented:

- Stop-loss
- Take-profit
- Mark-price evaluation
- Margin-based liquidation
- Manual close
- Long and short P&L

Remaining work:

- Maintenance-margin formula
- Liquidation fee
- Bankruptcy price
- Insurance-fund behavior if required
- Exact mark-price source integration

### Batch 3.4 — Snapshot and recovery — Complete at backend package level

Implemented:

- Snapshot persistence per market and account
- Snapshot sequence and state hashes
- Replay of events after the snapshot sequence
- Event hash verification during recovery
- Corrupt or tampered event rejection

Acceptance criteria:

- Rebuilt state exactly matches the live state.
- Recovery does not duplicate ledger effects.

### Batch 3.5 — Property and invariant testing — Complete for current engine scope

Tests cover the current engine invariants:

- Ledger debit/credit conservation
- Long/short symmetry
- No duplicate fills through idempotency
- Rejected orders preserve state
- Replay equivalence
- Liquidation boundaries
- Self-Lock enforcement
- Event tamper detection

---

## Phase 4 — Market Data and Messaging

### Goal

Connect the deterministic engine to live market prices and reliable service-to-service messaging.

### Batch 4.1 — Price-provider interface — Complete

Implemented an interface for:

- Connecting to a provider
- Receiving ticks
- Normalizing symbols
- Validating prices
- Detecting stale data
- Reconnecting
- Reporting provider health

Acceptance criteria:

- Provider-specific data does not leak into the engine.
- Recorded fixtures can replace live providers in tests.

### Batch 4.2 — Backpack BTC/USDC adapter — Complete

Implemented:

- Backpack connection
- BTC/USDC symbol mapping
- Price normalization
- Provider timestamps
- Reconnection handling
- Stale-price rejection

Acceptance criteria:

- Valid Backpack data becomes internal `price.tick` events.
- Bad or stale data is rejected and observable.

### Batch 4.3 — Redis Streams — Complete at package level

Defined streams for:

- Price ticks
- Order commands
- Engine events
- Ledger commands
- Notifications

Implemented:

- Consumer groups
- Acknowledgements
- Retries
- Dead-letter messages
- Idempotent consumers

Acceptance criteria:

- A service restart does not lose unacknowledged work.
- Re-delivery does not duplicate financial state.

### Batch 4.4 — Price poller and engine worker — Foundation complete

Added a price-poller service boundary that:

- Connects a market-data provider to Redis price publishing.
- Keeps the exchange adapter outside the engine.

The long-running engine worker remains the next Phase 4 batch. It must:

- Reads order commands
- Reads price ticks
- Loads state or snapshots
- Applies events
- Writes events and ledger transactions
- Publishes state updates

---

## Phase 5 — API and Authentication

### Goal

Expose safe, typed application interfaces for users and the frontend.

### Batch 5.1 — Elysia API foundation — Complete

Implemented:

- Elysia application
- Environment validation
- Health endpoint
- Readiness endpoint
- Runtime request validation with Elysia schemas
- Typed API service boundaries

### Batch 5.2 — Better Auth — Core integration complete

Implemented:

- Better Auth configuration with Drizzle adapter
- Email/password authentication enabled
- Elysia auth handler mounting
- Session resolution for protected routes
- Better Auth user, session, account, and verification schema

Acceptance criteria:

- Unauthenticated users cannot access account or order endpoints.
- Session secrets are not logged.

### Batch 5.3 — Account and market endpoints — Complete for current service boundary

Added endpoints for:

- Current user
- Account summary
- Current market price
- Orders
- Open positions

### Batch 5.4 — Order endpoints — Complete for current service boundary

Added endpoints for:

- Submit market order
- Read order status
- List open positions
- Close an open position at the current mark price
- Use idempotency keys
- Runtime body validation
- Engine-backed order acceptance and rejection

Acceptance criteria:

- Invalid requests fail before entering the stream.
- Response status reflects the engine decision.

Remaining Phase 5 hardening:

- Connect the API service to durable account/order repositories.
- Add order cancellation, stop-loss updates, and take-profit updates.
- Add Eden Treaty generation/use by the frontend.
- Add API rate limiting and request tracing.

---

## Phase 6 — Frontend Trading Slice

### Goal

Allow a user to complete and review a paper trade in the browser.

### Batch 6.1 — Next.js application shell — Complete

Implemented:

- Next.js App Router application
- Login screen
- Trading dashboard shell
- Navigation/status header
- Loading states
- Error and demo-mode states
- Responsive layout

### Batch 6.2 — Account dashboard — Complete

Displays:

- Virtual balance
- Available margin
- Used margin
- Open position
- Realized P&L
- Unrealized P&L
- Recent events

### Batch 6.3 — Trading screen — Complete

Implemented:

- Lightweight Charts price chart
- Long/short order form
- Quantity input
- Leverage input
- Stop-loss input
- Take-profit input
- Liquidation information
- Order rejection messages

### Batch 6.4 — Real-time updates — Initial polling complete

The dashboard currently refreshes API data periodically. WebSocket wiring remains for the next realtime batch:

- Price updates
- Order state
- Position changes
- Stop-loss execution
- Take-profit execution
- Liquidation notifications

### Batch 6.5 — History and event recorder — Core complete

Displays:

- Orders
- Fills
- Position history
- P&L
- Ledger activity
- Event timeline

The current dashboard includes a recent order-event recorder. Full historical pagination and ledger views remain hardening work.

---

## Phase 7 — Core Differentiators

### Goal

Turn the simulator into a learning and behavior-change product.

### Batch 7.1 — Self-Lock Contracts

The rule foundation exists. Complete the product feature by adding:

- API endpoints for creating rules
- Rule persistence
- Engine integration
- Maximum leverage rule
- Daily loss rule
- Consecutive-loss rule
- Cooldown after losses
- 24-hour delay before loosening rules
- UI for active and pending rules

Acceptance criteria:

- Violating orders are rejected before execution.
- Rules cannot be bypassed by retrying or using another client.

### Batch 7.2 — Verifiable Receipts

Build on the event hashing foundation:

- Hash-chain append service
- Previous-hash enforcement
- Latest-hash publication
- Receipt verification endpoint
- Verification UI
- Tamper-detection tests

Product wording must clearly state that receipts prove record integrity, not source-price correctness.

### Batch 7.3 — Time Machine

Implement:

- Select completed trade
- Select alternate entry time
- Change leverage
- Change stop-loss
- Change take-profit
- Replay using recorded ticks
- Compare original and replay results
- Keep replay isolated from real balances

Acceptance criteria:

- Replay uses the same engine implementation as live trading.
- Replay produces deterministic results.
- Replay cannot create real account ledger entries.

### Batch 7.4 — Survival Odds

Implement:

- Recent-volatility calculation
- Simulated price paths
- Liquidation probability estimate
- Reproducible simulation seed
- Input and model version recording
- Clear estimate disclaimer

The estimate must never override the deterministic trading engine by itself.

### Batch 7.5 — Autopsy Report

Generate structured facts first:

- Entry price
- Exit price
- Leverage
- Margin
- P&L
- Stop-loss distance
- Liquidation threshold
- Rule violations

An LLM may convert these facts into plain language. It must not calculate or invent the financial result.

### Batch 7.6 — Chaos Arena and Ghost Race

Optional scenarios:

- Flash crash
- Slippage
- Delayed execution
- Price-feed outage
- Liquidity gap
- Trading against a past self
- Friend-versus-friend replay

These must run in isolated sandbox accounts.

---

## Phase 8 — Reliability, Security, and Operations

### Goal

Make the system safe to operate and diagnose.

### Batch 8.1 — Observability

Add OpenTelemetry tracing across:

- API request
- Order command
- Redis message
- Engine decision
- Ledger write
- Database persistence
- WebSocket update

Track:

- Order latency
- Stream lag
- Retry count
- Price staleness
- Engine errors
- Liquidations
- Replay failures

### Batch 8.2 — Security controls

Implement:

- Rate limiting
- Input validation
- Authorization checks
- WebSocket authorization
- Secret management
- Audit logging
- Session hardening
- Duplicate-command protection

### Batch 8.3 — Failure recovery

Test:

- Redis restart
- PostgreSQL restart
- Engine restart
- Duplicate messages
- Delayed messages
- Stale prices
- Corrupt snapshots
- Provider outage

Acceptance criteria:

- No balance corruption occurs during retries or restarts.
- Recovery time is measured and documented.

### Batch 8.4 — Load testing

Use k6 for:

- Concurrent order submissions
- Price bursts
- Account reads
- WebSocket connections
- Event persistence throughput

Document supported limits and failure thresholds.

---

## Phase 9 — Pilot Release

### Goal

Release a controlled internal version that users can safely use for paper trading and learning.

### Batch 9.1 — Internal alpha

Include:

- One market
- Virtual balances
- Full event recording
- Ledger auditability
- Feature flags
- Error reporting

Exit criteria:

- Users can complete a trade without manual database edits.
- No critical balance or liquidation defects remain.

### Batch 9.2 — Beginner learning flows

Add:

- First-trade walkthrough
- Leverage explanation
- Liquidation warning
- Post-trade review
- Replay prompt after a loss
- Self-Lock recommendation

### Batch 9.3 — Release readiness

Verify:

- Paper-trading disclosures
- Survival Odds estimate language
- Backup and restore procedure
- Monitoring dashboards
- Alerting
- Incident runbooks
- Data-retention policy

### Batch 9.4 — Controlled pilot

Start with a small user group and measure:

- Completed practice trades
- Replay usage
- Repeated-loss behavior
- Self-Lock adoption
- Order rejection rate
- Engine error rate
- User-reported confusion

Do not add real-money functionality as part of this pilot.

---

## 5. Delivery gates

### Gate A — Foundation

Phase 1 is complete when the monorepo, local dependencies, shared types, and money primitives work from a clean checkout.

### Gate B — Financial correctness

Phases 2 and 3 are complete when the ledger, engine, liquidation rules, event persistence, and replay tests pass.

### Gate C — Vertical slice

Phases 4–6 reach this gate when a user can log in, view a live BTC/USDC chart, place a paper trade, observe execution, and close the position.

### Gate D — Auditability

The system reaches this gate when events can be replayed, snapshots can recover state, and receipts can detect event modification.

### Gate E — Learning product

The system reaches this gate when Time Machine, Self-Lock Contracts, and trade explanations work on real recorded sessions.

### Gate F — Pilot readiness

The system reaches this gate when observability, security, recovery, documentation, and user education are ready for controlled use.

## 6. Current implementation checkpoint

The repository currently has:

- Phase 1 complete.
- Phase 2 database schema, migration runner, ledger helpers, event integrity helpers, and persistence store complete.
- Phase 3 order, position, stop-loss, take-profit, liquidation, idempotency, persistence, snapshots, and replay behavior complete at backend package level.
- Self-Lock rules integrated into order acceptance.

The next engineering milestone is to build the long-running engine worker and connect it to Redis Streams, the API, and live market data. The deterministic backend packages are ready for that integration.

## 7. Definition of done for the project

Blackbox is ready for a pilot when:

- All financial state changes are ledger-backed.
- The engine is deterministic and replayable.
- Live prices are validated and recorded.
- Duplicate commands are harmless.
- Liquidation uses the documented mark-price rules.
- A user can review why a trade ended.
- A user can replay a completed trade.
- Self-Lock rules are enforced.
- Receipt verification detects modified history.
- The system is observable and recoverable.
- The product clearly remains virtual-money-only.
