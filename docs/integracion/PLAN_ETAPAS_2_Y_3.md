# Plan de integración de las Etapas 2 y 3 (preparación)

Autor: Claude, a petición de Marcos, 15-oct-2026. **Es preparación, no integración.** `AGENTS.md` fija «una etapa a la vez» y Nube mantiene la Etapa 1 activa hasta el binario final, las pruebas físicas y la auditoría final. Nada de aquí se integra ni autoriza avanzar de etapa. Los módulos puros están en `claude/fix-compat` (aprobada técnicamente por Nube en `9d0b544`); su integración sigue bloqueada hasta que Marcos lo decida en su chat con Codex PC.

## Qué ya existe (módulos puros, sin React Native)

| Módulo | Etapa | API principal |
|---|---|---|
| `src/domain/parser/` | 2 | `parseNaturalInput(texto, ctx)` |
| `src/domain/recurring.ts` | 2 | `generateRecurringTransactions({ rules, existingMonthsByRule, today, nowIso, newId, fxRateMicrosFor })` |
| `src/domain/budget.ts` | 2 | `budgetStatuses`, `budgetAlerts`, `monthlyCategorySpend` |
| `src/domain/importer/` | 3 | `analyzeImport(hoja, { fileContentHash, ... })`, `classifyDuplicates`, `summarizeBatch` |

Tablas y repositorios iniciales ya están en `src/data/futureRepositories.ts` (lotes, filas de importación, recurrentes, presupuestos, ajustes).

## Etapa 2 — qué debe construir Codex

1. **Barra de texto natural** en Gastos e Ingresos que llame a `parseNaturalInput` y muestre siempre una tarjeta de confirmación (monto, moneda, fecha, categoría y libro editables). Nada se guarda sin tocar «Confirmar». Un monto con el aviso `amount_negative` se rechaza con el mensaje del módulo.
2. **Voz:** el dictado nativo del teclado funciona sin código. Un botón de micrófono (es-DO con respaldo es-ES) exige elegir una librería: **verificar compatibilidad con Expo 57 y estado actual antes de fijarla** (regla 10 de `AGENTS.md`). Si no está disponible, el texto sigue 100 % operativo.
3. **Recurrentes:** pantalla de reglas y generación al abrir la app y al cambiar de mes.
   - `existingMonthsByRule` debe incluir también los meses de movimientos **borrados lógicamente**: el esquema v4+ reserva el mes aunque la fila esté borrada.
   - `fxRateMicrosFor` lo da la app; las reglas en USD sin tasa devuelven `needsRate` y la interfaz debe pedirla.
   - Los movimientos generados llevan `recurringId` y `recurringMonth`. Editar uno **no** puede borrar esos campos (ya cubierto en `AppDataContext`; añadir regresión).
4. **Presupuestos:** límite mensual por categoría en DOP base, barras de progreso y avisos al 80 % y 100 % con `budgetStatuses`. La notificación local es opcional: **verificar la librería de notificaciones antes de fijarla**.
5. **Pruebas:** el parser ya trae su batería; Codex debe añadir pruebas de integración (confirmación obligatoria, recurrentes sin duplicados contra SQLite real de pruebas, presupuesto por libro) y dejar `tests/fixtures/parser-cases.json` para que Marcos añada frases reales.

## Etapa 3 — qué debe construir Codex

1. **Lector de archivos** (.xlsx, .xls, .csv): elegir y fijar la librería tras **verificar procedencia, versión y avisos de seguridad en ese momento** (el paquete npm `xlsx` ha tenido avisos conocidos; comprobar de dónde distribuye hoy SheetJS sus versiones mantenidas). Convertir a `Cell[][]` con valores crudos (`raw: true`).
2. **`fileContentHash`:** SHA-256 en hex minúsculas de los **bytes del archivo original** (`expo-crypto`), calculado antes de interpretarlo. `analyzeImport` lanza si no es un SHA-256 válido. El hash por fila (`rowHash`) se inyecta con `HashFn`; no cambiar su formato una vez guardado.
3. **Interfaz:** el usuario elige libro (Personal o Negocio) y flujo (gasto o ingreso); correcciones de mapeo; bandeja de preimportación con suma exacta por moneda; filas con `suggestExclude` preseleccionadas **y visibles**; opción de importar consolidado o fila por fila; reversión completa por `batchId`.
4. **Persistencia:** conservar siempre las filas normalizadas en `ImportRow`, incluso si contablemente se consolida (regla 8). Si hace falta cambiar el esquema, migración numerada con prueba (regla 6).
5. **Pruebas:** con los archivos reales de Marcos, el total importado debe coincidir al centavo con el total anotado a mano. Añadir archivo renombrado, archivos solapados, un comercio llamado «Total», reembolsos y archivo corrupto.

## Lo que depende de Marcos

- **Antes de la Etapa 3:** 2 o 3 archivos reales (un cuadre de PedidosYa, un estado de cuenta, un recibo con ITBIS) con los datos personales borrados y su **total correcto anotado a mano**.
- Decidir si se autoriza integrar `claude/fix-compat` y tocar `money.ts` (M1, M2): lo comunica a Codex en su chat.
- Cerrar la Etapa 1: pruebas físicas PF-01 a PF-24.

## Controles que se mantienen en ambas etapas

Dinero en centavos enteros y toda conversión o redondeo en `money.ts`; Personal y Negocio nunca se suman; sin datos financieros en logs; los datos existentes nunca se ocultan al vencer Pro; pruebas, typecheck y Expo Doctor antes de cerrar la etapa; informe `docs/informes/INFORME_ETAPA_N.md` con salidas reales y hash; auditoría de Claude al terminar la Etapa 3.
