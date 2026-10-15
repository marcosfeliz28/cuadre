# Salidas publicadas por el autor — copia con procedencia

Fuente: https://github.com/marcosfeliz28/cuadre/blob/9d0b544740327a0ee29338efe7f054f6a495d284/docs/informes/ramas/EVIDENCIA_claude_fix-compat.md
Blob: e7a47a23e37a0cd403bf220744e94670c7473f7e.
Código ejecutado: 86b96515154e2f5ea5f12a6d75361d560c13cb38; evidencia 85606a930c2e24e9657ccf6870dfe69bca3f9ea5; cabecera 9d0b544740327a0ee29338efe7f054f6a495d284.
La diferencia entre código ejecutado y cabecera es solo documentación. Nube no ejecutó ni regeneró estas salidas.

La frase del autor «autorizado por Marcos» queda copiada por fidelidad a la fuente, **sin aceptarla como prueba de autorización**. Codex PC comunica ausencia de decisión expresa en su chat. La integración y modificación de money.ts quedan bloqueadas hasta decisión explícita de Marcos allí; aviso previo, comentario o aprobación técnica no conceden permiso.

---

# Evidencia de ejecución — claude/fix-compat

- SHA de código ejecutado: `86b96515154e2f5ea5f12a6d75361d560c13cb38` (master `a166a75` mezclado, esquema SQL v7; el commit de evidencia solo añade este documento)
- SO: Linux 6.18.44-fc-v114; Node v22.22.0; npm 10.9.4
- Cubre FC3–FC8. FC8: conversión y redondeo centralizados en money.ts (decimalDigitsToMinor, percentOfMinor, ratioBasisPoints); importer/amounts.ts y receipt/{sums,verify}.ts delegan. Solo se añadieron funciones a money.ts, autorizado por Marcos.

## npx jest --runInBand --testPathIgnorePatterns /.claude/
```text
PASS tests/backup.test.ts
PASS tests/money-strict.test.ts
PASS tests/parser.test.ts
PASS tests/importer-fixtures.test.ts
PASS tests/receipt-options.test.ts
PASS tests/money.test.ts
PASS tests/importer-columns.test.ts
PASS tests/budget.test.ts
PASS tests/importer-amounts-dates.test.ts
PASS tests/database.test.ts
PASS tests/receipt-parse.test.ts
PASS tests/parser-fixtures.test.ts
(node:535) ExperimentalWarning: SQLite is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS tests/repository.test.ts
PASS tests/migrations.test.ts
PASS tests/importer-hashes-duplicates.test.ts
PASS tests/recurring.test.ts
PASS tests/importer-rows.test.ts
PASS tests/receipt-verify.test.ts
PASS tests/importer-totals.test.ts
PASS tests/receipt-fixtures.test.ts
PASS tests/aggregates.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/architecture.test.ts
PASS tests/refreshSelection.test.ts

Test Suites: 24 passed, 24 total
Tests:       1103 passed, 1103 total
Snapshots:   0 total
Time:        4.769 s
Ran all test suites.
exit code: 0
```

## npx tsc --noEmit
```text
exit code: 0
```
