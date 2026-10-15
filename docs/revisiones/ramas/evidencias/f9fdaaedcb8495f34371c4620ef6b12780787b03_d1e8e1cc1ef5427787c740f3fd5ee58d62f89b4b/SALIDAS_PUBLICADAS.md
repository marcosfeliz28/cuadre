# Salidas publicadas por el autor — f9fdaae

Rama: `claude/fix-compat`.
Cabecera: `f9fdaaedcb8495f34371c4620ef6b12780787b03`.
Base: `d1e8e1cc1ef5427787c740f3fd5ee58d62f89b4b`.
Fuente: docs/informes/ramas/EVIDENCIA_claude_fix-compat.md, blob `ed56c29a6ba7062e655e5a52d42fc8ca412553b5`.

Nube no ejecutó esta suite. GitHub confirma que el SHA ejecutado `9d4a7b63cd9f69a5cf0486e268a5a0334a8c83d7` es el padre directo; después solo cambia el documento de evidencia, manteniendo código/pruebas/configuración idénticos. Copia íntegra:

---

# Evidencia de ejecución — claude/fix-compat

- SHA de código ejecutado: `9d4a7b63cd9f69a5cf0486e268a5a0334a8c83d7` (incluye merge de master `d1e8e1c`, esquema SQL v7; el commit de evidencia solo añade este documento)
- SO: Linux 6.18.44-fc-v114; Node v22.22.0; npm 10.9.4
- Cubre FC3–FC7 de la revisión de 7fdb4f5; FC8 pendiente (requiere cambio en money.ts, aviso previo a Marcos).

## npx jest --runInBand --testPathIgnorePatterns /.claude/
```text
PASS tests/backup.test.ts
PASS tests/importer-amounts-dates.test.ts
PASS tests/parser.test.ts
PASS tests/money-strict.test.ts
PASS tests/importer-fixtures.test.ts
PASS tests/recurring.test.ts
PASS tests/receipt-parse.test.ts
PASS tests/receipt-options.test.ts
PASS tests/importer-rows.test.ts
PASS tests/importer-hashes-duplicates.test.ts
PASS tests/receipt-verify.test.ts
PASS tests/parser-fixtures.test.ts
PASS tests/database.test.ts
PASS tests/budget.test.ts
PASS tests/importer-columns.test.ts
PASS tests/receipt-fixtures.test.ts
(node:872) ExperimentalWarning: SQLite is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS tests/repository.test.ts
PASS tests/money.test.ts
PASS tests/migrations.test.ts
PASS tests/importer-totals.test.ts
PASS tests/aggregates.test.ts
PASS tests/architecture.test.ts
PASS tests/refreshSelection.test.ts
PASS tests/futureRepositories.test.ts

Test Suites: 24 passed, 24 total
Tests:       1063 passed, 1063 total
Snapshots:   0 total
Time:        4.936 s, estimated 5 s
Ran all test suites.
exit code: 0
```

## npx tsc --noEmit
```text
exit code: 0
```
