# Blackbox

Blackbox is a deterministic paper-trading platform for learning from leveraged crypto trades.

## Local development

Requirements: Bun 1.4+, Docker, and Docker Compose.

```sh
bun install
docker compose up -d
bun test
bun run typecheck
```

The first implementation slice contains the shared fixed-decimal money model and a pure deterministic trading engine. The engine has no clock, network, database, or random-number dependencies; prices and time arrive as events.

## Project layout

- `packages/domain` — money and trading primitives
- `packages/contracts` — shared event contracts
- `services/engine` — deterministic trading engine
- `packages/db` — initial persistence schema
