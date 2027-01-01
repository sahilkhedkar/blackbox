# Blackbox

Blackbox is a virtual-money trading simulator that records every trading event and explains why a trader won, lost, or was liquidated.

It is designed as:

- A flight simulator for trading practice.
- A black-box recorder for reconstructing trading decisions.
- A learning system for improving leverage, risk management, and trading discipline.

Blackbox is for beginners learning leveraged trading without real-money risk and for traders who want to identify and correct repeated mistakes.

## What the product does

A user receives virtual funds and trades crypto prices using long or short positions, leverage, stop-loss, and take-profit. The platform records the price and order events that led to the final result.

After a trade closes, the user should be able to understand:

- Why the position made or lost money.
- How leverage affected the result.
- Whether a stop-loss or take-profit triggered.
- Why liquidation happened.
- Whether a lower-risk decision would have survived.
- Which personal risk rule was violated.

Future product features include Time Machine replay, Self-Lock Contracts, Verifiable Receipts, Survival Odds, Autopsy Reports, Chaos Arena, and Ghost Race.

The platform uses virtual money only. It does not custody funds, execute real trades, or guarantee financial outcomes.

Read the full explanation in the [product document](docs/product.md).

## Current implementation

The repository currently contains the deterministic backend foundation:

- Fixed-precision `bigint` money calculations
- Leveraged long and short position logic
- Margin reservation and release
- Stop-loss, take-profit, and liquidation evaluation
- Idempotent order handling
- Self-Lock rule primitives
- Drizzle database schema, PostgreSQL migration runner, and engine persistence coordinator
- Double-entry ledger validation
- Canonical event hashing and verification
- Snapshot recovery and replay
- Engine-level Self-Lock enforcement
- Elysia API with Better Auth integration and protected trading routes
- Backpack market-data normalization and WebSocket adapter
- Redis Streams primitives and price-poller service boundary
- Automated tests

The frontend dashboard is now implemented. The Redis engine worker and user-facing replay features are still planned. The API/auth foundation, Backpack adapter, price-poller/messaging foundation, and web dashboard are implemented and tested.

## Technology stack

- Runtime: Bun
- Language: TypeScript
- Monorepo: Turborepo
- Database: PostgreSQL with TimescaleDB
- ORM: Drizzle
- Local infrastructure: Docker Compose
- Planned messaging: Redis Streams
- Planned API: Elysia
- Planned frontend: Next.js, Lightweight Charts, Zustand
- Planned authentication: Better Auth
- Testing: Bun Test

## Local development

Requirements: Bun 1.4+, Docker, and Docker Compose.

```sh
bun install
bun run typecheck
bun test
```

Start local PostgreSQL and Redis:

```sh
docker compose up -d
```

Apply the database migration:

```sh
bun run db:migrate
```

Run the complete local check:

```sh
bun run check
```

## Project layout

- `packages/domain` — money, trading, and risk primitives
- `packages/contracts` — shared order and price-event contracts
- `packages/db` — Drizzle schema, migrations, ledger, and event integrity helpers
- `services/engine` — deterministic trading engine
- `services/price-poller` — market-data to Redis price-stream boundary
- `apps/api` — Elysia API, Better Auth integration, and paper-trading routes
- `apps/web` — Next.js trading dashboard with chart, order form, and account panels
- `packages/market-data` — provider interface and Backpack adapter
- `packages/messaging` — Redis Streams wrapper
- `docs/product.md` — detailed product explanation
- `docs/implementation-plan.md` — complete phase and batch roadmap

## Documentation

- [Product document](docs/product.md)
- [Implementation plan](docs/implementation-plan.md)
- [Documentation index](docs/README.md)
