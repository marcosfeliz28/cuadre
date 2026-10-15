# Salidas publicadas por el autor — copia con procedencia

Fuente: https://github.com/marcosfeliz28/cuadre/blob/bc27590bd53279b2ebfaeeb86870e6c98c2aca07/docs/informes/ramas/EVIDENCIA_claude_fix-compat.md
Blob: `f960468f47ad148b39634adfc688afcc6d6d629f`.
Cabecera revisada: `bc27590bd53279b2ebfaeeb86870e6c98c2aca07`. Código ejecutado: `16ed1c47df7df78c3a889a442d0ad49e73dfbbbd`.
GitHub confirma que el commit de cabecera solo modifica el documento de evidencia.
Estas salidas no fueron ejecutadas ni regeneradas por ChatGPT Nube.

---

# Evidencia de ejecución — claude/fix-compat

- SHA de código ejecutado: `16ed1c47df7df78c3a889a442d0ad49e73dfbbbd` (master `4a2bfa1` mezclado, esquema SQL v7; el commit de evidencia solo añade este documento)
- SO: Linux 6.18.44-fc-v114; Node v22.22.0; npm 10.9.4
- Cubre FC3–FC7 (FC4 reforzado: espaciado múltiple/tabuladores/NBSP tras signo y moneda). FC8 pendiente: requiere cambio en money.ts y aviso previo a Marcos.

## npx jest --runInBand --testPathIgnorePatterns /.claude/
```text
PASS tests/backup.test.ts
PASS tests/parser.test.ts
PASS tests/importer-fixtures.test.ts
PASS tests/money.test.ts
PASS tests/recurring.test.ts
PASS tests/importer-rows.test.ts
(node:356) ExperimentalWarning: SQLite is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS tests/migrations.test.ts
PASS tests/money-strict.test.ts
PASS tests/parser-fixtures.test.ts
PASS tests/receipt-fixtures.test.ts
PASS tests/database.test.ts
PASS tests/importer-amounts-dates.test.ts
PASS tests/importer-hashes-duplicates.test.ts
PASS tests/receipt-options.test.ts
PASS tests/receipt-parse.test.ts
PASS tests/repository.test.ts
PASS tests/receipt-verify.test.ts
PASS tests/budget.test.ts
PASS tests/importer-columns.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/aggregates.test.ts
PASS tests/importer-totals.test.ts
PASS tests/refreshSelection.test.ts
PASS tests/architecture.test.ts

Test Suites: 24 passed, 24 total
Tests:       1100 passed, 1100 total
Snapshots:   0 total
Time:        4.362 s, estimated 5 s
Ran all test suites.
exit code: 0
```

## npx tsc --noEmit
```text
exit code: 0
```
