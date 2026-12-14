# Database package

The database package owns the Drizzle schema, PostgreSQL client, migration command, ledger validation, and canonical engine-event helpers.

Run the migration after starting PostgreSQL:

```sh
bun run db:migrate
```

The ledger and event helpers are pure TypeScript and can be tested without a running database.
