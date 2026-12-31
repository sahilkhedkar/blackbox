CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Trader',
  email TEXT NOT NULL UNIQUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  image TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE auth_sessions (
  id TEXT PRIMARY KEY, expires_at TIMESTAMPTZ NOT NULL, token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_address TEXT, user_agent TEXT, user_id TEXT NOT NULL REFERENCES users(id)
);

CREATE TABLE auth_accounts (
  id TEXT PRIMARY KEY, account_id TEXT NOT NULL, provider_id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
  access_token TEXT, refresh_token TEXT, id_token TEXT, access_token_expires_at TIMESTAMPTZ, refresh_token_expires_at TIMESTAMPTZ,
  scope TEXT, password TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE auth_verifications (
  id TEXT PRIMARY KEY, identifier TEXT NOT NULL, value TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  market TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('long', 'short')),
  quantity NUMERIC(30, 0) NOT NULL CHECK (quantity > 0),
  leverage NUMERIC(10, 0) NOT NULL CHECK (leverage >= 1),
  status TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, idempotency_key)
);

CREATE TABLE positions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  order_id TEXT NOT NULL REFERENCES orders(id),
  market TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('long', 'short')),
  quantity NUMERIC(30, 0) NOT NULL,
  entry_price NUMERIC(30, 6) NOT NULL,
  margin NUMERIC(30, 6) NOT NULL,
  status TEXT NOT NULL,
  opened_at TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ
);

CREATE TABLE ledger_entries (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  asset TEXT NOT NULL,
  amount NUMERIC(30, 6) NOT NULL CHECK (amount > 0),
  direction TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE engine_events (
  id TEXT PRIMARY KEY,
  sequence BIGINT NOT NULL,
  market TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  previous_hash TEXT,
  event_hash TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  UNIQUE (market, sequence),
  UNIQUE (event_hash)
);

CREATE TABLE engine_snapshots (
  market TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  sequence BIGINT NOT NULL,
  state JSONB NOT NULL,
  state_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (market, account_id)
);

CREATE TABLE self_lock_rules (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  max_leverage NUMERIC(10, 0),
  max_consecutive_losses INTEGER,
  consecutive_losses INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE price_ticks (
  market TEXT NOT NULL,
  observed_at TIMESTAMPTZ NOT NULL,
  sequence BIGINT NOT NULL,
  provider TEXT NOT NULL,
  mark_price NUMERIC(30, 6) NOT NULL,
  PRIMARY KEY (market, observed_at, sequence)
);
SELECT create_hypertable('price_ticks', by_range('observed_at'), if_not_exists => TRUE);
