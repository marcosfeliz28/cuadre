# Salidas publicadas por el autor — b8819e1

Rama: `claude/fix-compat`.
Cabecera: `b8819e15d00294acbb8397a12d1f23d57b1cce45`.
Base: `24626a98c0c2f73f07da87e7d7835d47a5801588`.
Fuente: docs/informes/ramas/EVIDENCIA_claude_fix-compat.md, blob `4691347955dcf6563ea8d09929e10a12fda2af74`.

Nube no ejecutó esta suite. GitHub confirma que el SHA ejecutado `556dcd565f85df066bfab30ed9fad281de4df8ea` es el padre directo de la cabecera; después solo cambia la evidencia, con código/pruebas/configuración/dependencias idénticos. Copia íntegra:

---

# Evidencia de ejecución — claude/fix-compat

- SHA de código ejecutado: `556dcd565f85df066bfab30ed9fad281de4df8ea` (master `24626a9` mezclado, esquema SQL v7; el commit de evidencia solo añade este documento)
- SO: Linux 6.18.44-fc-v114; Node v22.22.0; npm 10.9.4
- Cubre FC3–FC7 (FC4/FC6/FC7 reforzados tras la revisión de f9fdaae). FC8 pendiente: requiere cambio en money.ts y aviso previo a Marcos.

## npx jest --runInBand --testPathIgnorePatterns /.claude/
```text
PASS tests/backup.test.ts
PASS tests/parser.test.ts
PASS tests/receipt-fixtures.test.ts
PASS tests/budget.test.ts
PASS tests/importer-fixtures.test.ts
PASS tests/database.test.ts
PASS tests/importer-rows.test.ts
PASS tests/recurring.test.ts
PASS tests/money-strict.test.ts
PASS tests/importer-hashes-duplicates.test.ts
PASS tests/receipt-parse.test.ts
PASS tests/receipt-options.test.ts
PASS tests/money.test.ts
(node:370) ExperimentalWarning: SQLite is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS tests/repository.test.ts
PASS tests/migrations.test.ts
PASS tests/importer-amounts-dates.test.ts
PASS tests/importer-columns.test.ts
PASS tests/receipt-verify.test.ts
PASS tests/parser-fixtures.test.ts
PASS tests/aggregates.test.ts
PASS tests/importer-totals.test.ts
PASS tests/architecture.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/refreshSelection.test.ts

Test Suites: 24 passed, 24 total
Tests:       1094 passed, 1094 total
Snapshots:   0 total
Time:        5.031 s
Ran all test suites.
exit code: 0
```

## npx tsc --noEmit
```text
exit code: 0
```
