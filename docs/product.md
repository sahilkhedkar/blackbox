# Blackbox Product Document

## 1. Product in one sentence

Blackbox is a virtual-money trading simulator that records every trading event and explains why a trader won, lost, or was liquidated.

## 2. The idea behind the name

In aviation, an aircraft black box records what happened during a flight so an incident can be reconstructed afterward. Blackbox applies the same idea to trading.

The platform is both:

- A flight simulator for trading practice.
- A black-box recorder for reconstructing trading decisions.

The goal is not only to show a final profit or loss. The goal is to show the chain of decisions and market events that produced that result.

## 3. The problem Blackbox solves

### 3.1 Trading platforms show results without enough explanation

A normal trading simulator may tell a user:

```text
Trade closed
Loss: $500
```

That result does not answer the important learning questions:

- Was the position too large?
- Was the leverage too high?
- How far did the market move against the position?
- Was there a stop-loss?
- Why did the stop-loss trigger when it did?
- How close was the position to liquidation?
- Would a lower leverage setting have survived?
- Was this the user’s third consecutive loss?

Blackbox stores the relevant events and calculates the facts needed to answer those questions.

### 3.2 Beginners learn risk after losing real money

Leverage makes a small price movement create a large account impact. A beginner may understand the word “20x” but not understand how quickly that position can be liquidated.

Blackbox provides a virtual environment where users can experience margin reservation, unrealized losses, stop-loss execution, take-profit execution, and liquidation without risking real funds.

### 3.3 Traders repeat emotional behavior

A trader may know that revenge trading is harmful but continue trading after several losses. Warnings alone are easy to ignore.

Blackbox introduces user-defined enforcement rules. A user can decide:

```text
Do not use more than 5x leverage.
Stop after 3 consecutive losses.
Pause trading for 24 hours after the limit is reached.
```

The engine can reject a new order that violates an active rule.

### 3.4 It is difficult to compare alternate decisions

After a loss, users often ask what would have happened with less leverage, a later entry, a different stop-loss, or an earlier exit. Blackbox will replay the recorded price history with alternate decisions so the user can compare the original and hypothetical outcomes.

### 3.5 Historical records should be auditable

Blackbox will hash-chain event records. Each event includes the hash of the previous event, making later modification detectable.

This proves record integrity after publication. It does not prove that the original market-data provider was correct.

## 4. Who Blackbox is for

### Beginners

Beginners can learn long versus short positions, leverage, margin, liquidation, stop-loss, take-profit, and position sizing without risking real funds.

### Traders improving their process

Existing traders can review bad trades, identify repeated mistakes, test leverage choices, practice risk rules, replay decisions, and build discipline through enforced limits.

### Trading educators and communities

Later versions can support instructor-created scenarios, replay assignments, shared challenges, Ghost Races, and classroom analytics based on simulated trades.

## 5. What a user does in Blackbox

### Step 1 — Receive virtual funds

The user starts with a virtual account balance. The balance is not real money and cannot be withdrawn.

### Step 2 — View the market

The user views a BTC/USDC price chart. The first release uses one market to keep the engine, data, and learning experience focused.

### Step 3 — Configure a trade

The user chooses long or short, quantity, leverage, optional stop-loss, and optional take-profit. The platform can show required margin, remaining balance, estimated liquidation level, and active Self-Lock restrictions.

### Step 4 — Submit the order

The system validates account identity, quantity, leverage, available margin, existing-position rules, idempotency, and Self-Lock Contracts. The order is accepted or rejected with a specific reason.

### Step 5 — Observe the position

As new mark prices arrive, the position can remain open, reach its stop-loss, reach its take-profit, be manually closed, or be liquidated.

### Step 6 — Review the result

The user sees entry price, exit price, side, quantity, leverage, margin, realized P&L, close reason, price movement, and related engine events.

### Step 7 — Learn from the trade

The user can replay the trade, compare lower leverage, test another stop-loss, inspect a rule violation, and create or adjust a Self-Lock rule.

## 6. Trading concepts

### Long position

A long position benefits when price rises and loses when price falls.

```text
Long P&L = (exit price - entry price) × quantity
```

### Short position

A short position benefits when price falls and loses when price rises.

```text
Short P&L = (entry price - exit price) × quantity
```

### Leverage and margin

Leverage allows a larger position with less reserved margin. It increases how quickly gains and losses affect the reserved margin. Margin is removed from available balance while a position is open and returned with the position’s P&L when it closes.

### Mark price

Liquidation decisions use mark price rather than the last individual trade price. This reduces the risk that one abnormal trade causes an incorrect liquidation decision.

### Stop-loss and take-profit

A stop-loss closes a position at a loss boundary. A take-profit closes it at a profit boundary. Both are evaluated against mark-price events.

### Liquidation

Liquidation closes a position when its reserved margin has been consumed according to the documented risk rules. The exact formula will become more complete as maintenance margin, fees, and slippage are implemented.

## 7. What makes Blackbox different

### Event-first recording

The platform records the sequence of price events, order requests, order decisions, margin changes, position changes, and closing reasons. This makes each trade reconstructable.

### Deterministic replay

The engine receives prices and timestamps as inputs. The same inputs must produce the same result, allowing the same engine to power live paper trading, Time Machine replay, testing, and crash recovery.

### Self-enforcement

Blackbox can enforce personal risk rules instead of only displaying warnings.

### Explanations grounded in calculations

The financial engine calculates facts. A future language model may turn those facts into plain language, but it must not invent prices, P&L, or liquidation reasons.

## 8. Core product features

### Core trading basics

- Login and account sessions
- Virtual balance
- Live market prices
- Long and short orders
- Leverage
- Stop-loss and take-profit
- Liquidation
- Position and order history

### Time Machine

Replay a completed trade with alternate leverage, entry time, stop-loss, take-profit, and position size. Replay is isolated from the user’s actual simulated balance.

### Self-Lock Contracts

Users can define maximum leverage, maximum daily loss, maximum consecutive losses, cooldowns, and session limits. Loosening an active rule should require a 24-hour delay.

### Verifiable Receipts

Receipts answer whether stored records changed after they were recorded. They do not prove that the original exchange price was correct.

### Survival Odds

Survival Odds estimates liquidation probability using recent volatility and simulated price paths. It is always an estimate, not a guarantee.

### Autopsy Report

The engine produces facts such as entry, exit, leverage, margin, P&L, stop-loss distance, and liquidation reason. An LLM may turn those facts into a plain-language explanation.

### Chaos Arena and Ghost Race

Optional future modes will provide controlled flash crashes, slippage, outages, historical replay challenges, and races against a past self or another user.

## 9. Current implementation versus product vision

### Implemented now

The repository contains fixed-precision money, leveraged long and short position logic, margin reservation and release, stop-loss, take-profit, liquidation, manual close, idempotency, engine-level Self-Lock enforcement, Drizzle schema, PostgreSQL migration runner, atomic ledger/event/snapshot persistence, replay recovery, event hashing, and automated tests.

### Not yet implemented

The repository does not yet provide a browser interface, user authentication, a running HTTP API, Backpack price polling, Redis workers, WebSocket updates, Time Machine UI, Survival Odds, Autopsy Reports, or production deployment.

## 10. Safety boundaries

Blackbox is virtual-money-only. It will not initially accept deposits, process withdrawals, place exchange orders, custody crypto, promise profitable strategies, present estimates as certainty, or treat AI wording as financial advice.

## 11. Product success criteria

Blackbox is successful when a user can:

```text
Practice a trade
→ See the exact result
→ Understand why it happened
→ Replay a different decision
→ Set a personal risk rule
→ Practice again with better discipline
```

The primary measure is not simply simulated profit. It is whether users understand their decisions and improve their risk behavior through repeated practice.
