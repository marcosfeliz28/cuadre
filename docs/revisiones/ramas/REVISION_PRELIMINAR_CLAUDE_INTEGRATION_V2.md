# Revisión preliminar — `claude/integration-v2`

## Identidad exacta

- Rama: `origin/claude/integration-v2`
- Cabecera revisada: `29ce288d612c5b87ea76f8b780be68a61c090d6a`
- Base común con `master` al revisar: `4b286d0d95dc94ea7be8a83f808d9b702dc30bac`
- Worktree aislado: `.claude/review-integration-v2`

## Alcance observado

La rama integra en un solo historial los cinco módulos futuros: parser, recurrentes/presupuestos, importador, recibos y respaldo. Además añade una auditoría de Etapa 1, una prueba monetaria y un ajuste dentro del módulo de recibos. No modifica `src/domain/types.ts` ni `src/domain/money.ts`.

Por contener Etapas 2–5 juntas, **no debe fusionarse en bloque** sobre `master`. La integración correcta sigue siendo revisar e integrar cada rama `claude/*` al llegar a su etapa.

## Evidencia ejecutada sobre la cabecera exacta

```text
npm test -- --runInBand
Test Suites: 20 passed, 20 total
Tests:       1 todo, 974 passed, 975 total

npm run typecheck
tsc --noEmit
exit 0

npm run doctor
21/21 checks passed. No issues detected!
```

## Hallazgo de integración bloqueante para Etapa 2

`src/domain/parser/amounts.ts` usa `convertToBaseMinor(mantissa, factor * RATE_SCALE)` para multiplicadores `mil` y `millón`. Desde `master` `1eff60f`, `convertToBaseMinor` rechaza tasas mayores de 1,000 DOP/USD. Por tanto, al integrar sin adaptación, expresiones de millones fallarían aunque las pruebas de la rama pasen sobre su base antigua.

Resolución prevista al integrar `claude/parser`: conservar intacta la lógica propuesta por Claude en su rama y adaptar la llamada en la integración para usar multiplicación entera segura que no confunda un factor numérico con una tasa de cambio. Luego ejecutar de nuevo todo el conjunto de pruebas contra el `master` actualizado.

## Observaciones adicionales

- `src/domain/recurring.ts` documenta que el índice único ignora borrados, pero `master` ya usa esquema v4 y reserva el mes incluso tras borrado lógico. El comentario y las consultas de integración deberán alinearse con v4.
- El único `test.todo` de la rama pide rechazar tasas superiores a 1,000; ese caso ya está resuelto y probado en `master` `1eff60f`.
- La auditoría de Etapa 1 de Claude fue revisada por separado en `docs/revisiones/REVISION_CLAUDE_ETAPA_1.md`.

## Dictamen preliminar

- Pruebas propias de la rama: pasan.
- Fusión de `claude/integration-v2`: rechazada por mezclar etapas y por incompatibilidad con el contrato monetario actualizado.
- Ramas individuales: pendientes de revisión completa y de la revisión independiente de ChatGPT Nube en la etapa correspondiente.
