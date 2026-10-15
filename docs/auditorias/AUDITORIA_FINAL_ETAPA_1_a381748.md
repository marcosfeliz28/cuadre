# Auditoría externa final de Etapa 1 — Claude (versión 2)

- Master auditado: `a3817489027343433004641c6223a7cf799898f1`. Producto de referencia aprobado: `839e2b33592507350155b6d23be6b451170d1de2`; fuente del APK candidato: `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`.
- Esta versión corrige la anterior (`404d47e`) tras la revisión de Nube: añade las salidas reales completas (AE2) y corrige las afirmaciones de ausencia de pruebas (AE1).
- Entorno de ejecución: Linux 6.18, Node v22.22.0, npm 10.9.4. Es distinto del entorno del informe de Codex (Windows, Node 24.21.0, npm 12.2.0).
- Alcance: revisión estática del código y la configuración, y repetición de pruebas y comprobaciones. **No** se descargó ni ejecutó el APK, no se consultó EAS y no se probó nada en dispositivo.
- Salidas reales completas: [`evidencias/etapa1-a381748/SALIDAS.md`](evidencias/etapa1-a381748/SALIDAS.md) (diffs, `tsc`, Jest, búsquedas y resumen de `npm audit`) y [`npm-audit.json`](evidencias/etapa1-a381748/npm-audit.json) (salida JSON completa de `npm audit --omit=dev`).

## Veredicto: APROBAR CON CAMBIOS (solo código y configuración)

Esta auditoría no cierra la Etapa 1. Siguen pendientes las pruebas físicas PF-01 a PF-24 en Android e iPhone/TestFlight, la aceptación de su evidencia, la decisión de Marcos sobre `money.ts` y los demás controles del sistema. Rellenar una tabla no autoriza avanzar de etapa.

## Comprobaciones ejecutadas (resultado; salida completa en SALIDAS.md)

| Comando | Resultado |
|---|---|
| `git diff --stat 839e2b3 a381748 -- src app tests app.json eas.json package.json package-lock.json` | salida vacía, exit 0 |
| `git diff --stat 4bbb616 a381748` (mismas rutas) | salida vacía, exit 0 |
| `npx tsc --noEmit` | salida vacía, exit 0 |
| `npx jest --runInBand --testPathIgnorePatterns /.claude/` | 8 suites, 93 pruebas pasan, exit 0 |
| `grep -rnE "console\." src app` | sin coincidencias, exit 1 |
| `grep -rnE "toFixed\|Math\.(round\|floor\|ceil)" src app` | 3 coincidencias: `TransactionModal.tsx:37` (M2), `HomeScreen.tsx:74` (porcentaje en pantalla, no es dinero) y `money.ts:79` (`Math.floor` en `formatRateMicros`, operación legítima de tasas dentro del módulo obligatorio) |
| `npm audit --omit=dev` | 41 vulnerabilidades (15 moderadas, 26 altas), exit 1 |

## Estado de los hallazgos de mi auditoría anterior (`07e63a9`)

| Id | Estado | Alcance y evidencia |
|---|---|---|
| A1 Negocio bloqueado en APK preview | **Cerrado en código y configuración** | `entitlements.ts:29-30` desbloquea con `EXPO_PUBLIC_INTERNAL_PREVIEW`; `eas.json` lo pone en `true` en development y preview y en `false` en production. No demuestra el comportamiento instalado: mantener PF-23. |
| A2 editar borra campos de recurrentes e importación | **Cerrado** | `AppDataContext.tsx:139-142` conserva `batchId`, `recurringId`, `recurringMonth` y `rowHash`. Hay comprobación publicada que ejecuta el proveedor real: `docs/revisiones/evidencias/etapa-1-839e2b3/verify-incremental.cjs` (blob `eb9d485f`), con salida `provider_linked_edit` en `RESULTADOS_CONTROLES.md` (blob `8e03ff71`): conserva `batchId`, `recurringId/month`, `rowHash`, `deletedAt` y el dinero. Corrijo mi afirmación anterior: **no es cierto que nunca se probara**. Lo que falta es una regresión dedicada dentro de la suite Jest, que sería un complemento, no una carencia absoluta. |
| M1 «10.555» | **Abierto: riesgo de interpretación de entrada** | `parseAmountToMinor('10.555')` devuelve 1 055 500 centavos (RD$ 10 555,00) y el formulario no avisa. No es un error aritmético del parser: la sintaxis de miles está aceptada a propósito por las pruebas (`1.200` → 120 000 centavos). Pido confirmación explícita ante este patrón y una regresión, **sin cambiar silenciosamente los formatos aceptados**. Cambiar formatos monetarios aceptados es una decisión que debe plantearse primero a Marcos. |
| M2 `toFixed` fuera de `money.ts` | **Abierto, bajo: mantenimiento** | `TransactionModal.tsx:37` formatea visualmente `amountMinor / 100`. No es el fallo de tasa R1 y no se demuestra pérdida de centavos con el tope de 9e12 centavos. Centralizarlo cumpliría la regla 1. `HomeScreen.tsx:74` usa `Math.round` solo para un porcentaje en pantalla, no para dinero. |
| M3 coherencia de importes en persistencia | **Abierto: observación de defensa** | El DDL exige signos y rangos básicos, no la igualdad DOP/tasa/base. `AppDataContext` calcula el equivalente y normaliza DOP, y `upsertTransaction` valida importes y calendario. No se demostró corrupción por el formulario normal. Si se corrige, debe validarse en el límite común del repositorio con regresión; solo se necesita migración nueva si cambia el esquema, y nunca se reescriben migraciones históricas. |
| M4 cobertura de pruebas | **Parcial; corrijo mi afirmación anterior** | Existe una prueba Jest del sembrado concurrente (`tests/repository.test.ts`, blob `0104b8e3`, importa `seedInitialData`), y las salidas `seed_reentry_during_save` y `settings_seed_upsert_concurrent` están en `RESULTADOS_CONTROLES.md`. No hay prueba dedicada de `SecurityContext`, y el harness del proveedor no es una prueba de dispositivo ni de SecureStore. |
| M5 tiendas | **Abierto, por verificar** | `usesNonExemptEncryption:false` junto con SQLCipher no prueba por sí solo un incumplimiento. Hay que verificar la clasificación de cifrado y las consolas aplicables antes de tienda o TestFlight. No es una determinación legal. Siguen pendientes política de privacidad, formularios de datos, identificador y propietario EAS provisionales. |
| B2 desactivar bloqueo | **Abierto: endurecimiento** | `SecurityContext.tsx:69-77` autentica al activar y no al desactivar, dentro de una sesión ya accesible. No se demuestra que permita eludir una pantalla bloqueada. Hay que definir y probar el comportamiento de desactivación antes de cambiarlo. |
| B3 `AppState` `inactive` | **Abierto: sin reproducción nativa** | `SecurityContext.tsx:45-47` bloquea con `state !== 'active'`. El posible re-bloqueo por diálogos de iOS no está confirmado; requiere reproducción nativa (PF-10, PF-11, PF-18, PF-22) con secuencia y estado del sistema registrados. |

## Cumplimiento de reglas duras (verificado en código)

- Dinero en enteros y conversión en `money.ts`; excepción de formato visual en M2.
- Fallo de SQLite o cifrado bloquea con error visible (comprobación de `cipher_version`, validación de clave, sin fallback).
- Libros separados, sin sumas entre Personal y Negocio.
- Sin `console.*` en `src/` ni `app/`.
- Migraciones numeradas hasta v7.
- Android: `allowBackup:false` y permisos mínimos. Esto es configuración, no acredita el manifiesto efectivo de un APK instalado.

## Cambios requeridos antes de cerrar la etapa

1. **M1:** confirmación explícita ante el patrón de tres dígitos tras separador, con regresión y sin cambiar formatos aceptados; si se plantea cambiarlos, decisión previa de Marcos.
2. **M2:** centralizar el formateo en `money.ts` (requiere el aviso previo de Marcos).
3. **A2:** opcional, una regresión dedicada de `saveTransaction` en Jest como complemento.
4. **M3, B2:** decidir y probar el comportamiento antes de cambiar; M3 en el límite del repositorio.
5. **M5:** verificar cifrado, privacidad y publicador antes de TestFlight.
6. **Pruebas físicas PF-01 a PF-24** en Android e iPhone, con la aceptación de su evidencia, más las demás puertas del sistema y la auditoría final aplicable.

## No verificado

APK `39dec9ea…` (descarga, SHA-256, contenido), build EAS, SQLCipher, SecureStore y biometría en dispositivo, letra grande, modo oscuro, TestFlight, Expo Doctor y exportaciones Metro (no repetidos aquí).
