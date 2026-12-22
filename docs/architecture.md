# Blackbox Architecture Overview

## Product flow

```text
Price provider
    ↓
Price poller
    ↓
Redis price stream
    ↓
Deterministic engine
    ↓
Engine events and ledger transactions
    ↓
PostgreSQL / TimescaleDB
    ↓
API and WebSocket updates
    ↓
Trading dashboard
```

## Current repository boundary

The repository currently implements the domain package, event contracts, deterministic engine, and database package. The API, price poller, WebSocket layer, and frontend are planned services.

## Data ownership

- `packages/domain` owns money, positions, orders, and risk primitives.
- `packages/contracts` owns messages shared between services.
- `services/engine` owns deterministic state transitions.
- `packages/db` owns schemas, migrations, ledger validation, and event integrity helpers.
- The future API will own authentication and user-facing request validation.
- The future price poller will own exchange-specific market-data handling.

## Important boundaries

The engine must not directly call PostgreSQL, Redis, an exchange, or the system clock. Adapters outside the engine provide events and persist the engine’s output.

Database writes must happen through durable transactions. Balance changes must be represented by balanced ledger entries. Event records must retain sequence and hash information for replay and verification.

## Recovery model

The planned recovery sequence is:

```text
Load latest snapshot
    ↓
Read events after snapshot sequence
    ↓
Replay through the deterministic engine
    ↓
Compare rebuilt state checksum
    ↓
Resume processing
```

This allows the engine to recover after a process restart without inventing state or duplicating ledger effects.
