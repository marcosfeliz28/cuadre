# Evidencia de ejecución — claude/fix-compat

- SHA de código ejecutado: `909180b0f8c6796820c63b21479380102c13a4a6` (base master `4bbb616`, esquema SQL v7)
- SO: Linux 6.18.44-fc-v114; Node v22.22.0; npm 10.9.4

## npx jest --runInBand --testPathIgnorePatterns /.claude/
```text
PASS tests/backup.test.ts
PASS tests/parser.test.ts
PASS tests/money.test.ts
PASS tests/database.test.ts
PASS tests/importer-fixtures.test.ts
PASS tests/receipt-verify.test.ts
(node:511) ExperimentalWarning: SQLite is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS tests/repository.test.ts
PASS tests/receipt-parse.test.ts
PASS tests/recurring.test.ts
PASS tests/budget.test.ts
PASS tests/importer-amounts-dates.test.ts
PASS tests/importer-rows.test.ts
PASS tests/receipt-options.test.ts
PASS tests/migrations.test.ts
PASS tests/money-strict.test.ts
PASS tests/receipt-fixtures.test.ts
PASS tests/importer-hashes-duplicates.test.ts
PASS tests/aggregates.test.ts
PASS tests/parser-fixtures.test.ts
PASS tests/importer-columns.test.ts
PASS tests/importer-totals.test.ts
PASS tests/architecture.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/refreshSelection.test.ts

Test Suites: 24 passed, 24 total
Tests:       1010 passed, 1010 total
Snapshots:   0 total
Time:        5.687 s
Ran all test suites.
exit code: 0
```

## npx tsc --noEmit
```text
exit code: 0
```
