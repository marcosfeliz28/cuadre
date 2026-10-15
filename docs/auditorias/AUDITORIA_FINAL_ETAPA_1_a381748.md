# Auditoría externa final de Etapa 1 — Claude

- Master auditado: `a3817489027343433004641c6223a7cf799898f1`.
- Código: sin cambios en `src/`, `app/`, `tests/`, `app.json`, `eas.json` ni `package.json` respecto de `839e2b33592507350155b6d23be6b451170d1de2` (aprobado por Nube) ni de `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba` (fuente del APK candidato). Comprobado con `git diff --stat` (salida vacía).
- Entorno: Linux 6.18, Node v22.22.0, npm 10.9.4 (el informe usa Windows/Node 24; no son el mismo entorno).
- Alcance: revisión estática del código y configuración, y repetición de pruebas. **No** se descargó ni ejecutó el APK, no se consultó EAS y no se probó nada en dispositivo.

## Veredicto: APROBAR CON CAMBIOS (solo código y configuración)

La etapa **no se puede cerrar** hasta que Marcos complete las pruebas físicas PF-01 a PF-24 con resultados reales. Esta auditoría no las sustituye.

## Comprobaciones ejecutadas

| Comando | Resultado |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npx jest --runInBand --testPathIgnorePatterns /.claude/` | 8 suites, 93 pruebas, todas pasan (coincide con el informe) |
| `npm audit --omit=dev` | 41 vulnerabilidades (15 moderadas, 26 altas), coincide con el informe |
| `grep console.` en `src/` y `app/` | sin resultados (regla 5) |

## Hallazgos de mi auditoría anterior (`07e63a9`) y su estado

| Id | Estado | Evidencia |
|---|---|---|
| A1 Negocio bloqueado en APK preview | **Cerrado** | `entitlements.ts:29-30` desbloquea con `EXPO_PUBLIC_INTERNAL_PREVIEW`; `eas.json` lo pone en `true` en development y preview y en `false` en production |
| A2 editar borra campos de recurrentes e importación | **Cerrado en código** | `AppDataContext.tsx:139-142` conserva `batchId`, `recurringId`, `recurringMonth`, `rowHash`. Falta una prueba directa de `saveTransaction`; solo hay prueba del upsert (`repository.test.ts`) |
| M1 `10.555` se lee como 10 555,00 sin aviso | **Abierto** | `parseAmountToMinor` no avisa; sin prueba. Riesgo de monto 1000 veces mayor |
| M2 `toFixed` fuera de `money.ts` | **Abierto, bajo** | `TransactionModal.tsx:37` formatea `amountMinor / 100` con `toFixed(2)`. Con el tope de 9e12 centavos el resultado es exacto, pero incumple la regla 1. `HomeScreen.tsx:74` usa `Math.round` solo para un porcentaje de pantalla, no es dinero |
| M3 la base no valida coherencia de importes | **Abierto** | `migrations.ts` solo exige `fx_rate_micros > 0` y `amount_base_minor >= 0`; la coherencia (DOP con tasa 1 000 000, base = conversión) vive solo en el dominio |
| M4 cobertura de pruebas | **Parcial** | Sin pruebas de `saveTransaction`, `SecurityContext`, `seed.ts` |
| M5 cumplimiento de tiendas | **Abierto** | `usesNonExemptEncryption:false` con SQLCipher por confirmar; faltan política de privacidad y formularios de datos; identificador y propietario EAS provisionales |
| B2 desactivar bloqueo sin autenticar | **Abierto** | `SecurityContext.tsx:69-77` solo autentica al activar |
| B3 `AppState` bloquea con `inactive` | **Abierto** | `SecurityContext.tsx:45-47` (`state !== 'active'`), posible re-bloqueo en iOS por diálogos del sistema |

## Cumplimiento de reglas duras (verificado en código)

- Dinero en enteros, conversión y redondeo en `money.ts`, salvo M2 (solo visualización).
- Fallo de SQLite o cifrado bloquea con error visible (comprobación de `cipher_version`, validación de clave, sin fallback).
- Libros separados: sin sumas entre Personal y Negocio.
- Sin logs de datos financieros.
- Migraciones numeradas hasta v7 con pruebas.
- Android: `allowBackup:false`, permisos mínimos (`USE_BIOMETRIC`, `USE_FINGERPRINT`).

## Cambios requeridos antes de cerrar la etapa

1. **M1:** avisar o pedir confirmación en montos con patrón de tres dígitos tras separador, con prueba.
2. **M2:** mover el formateo de `TransactionModal.tsx:37` a `money.ts`.
3. **A2:** añadir prueba de regresión de `saveTransaction` que conserve los cuatro campos.
4. **M5:** decidir y documentar cumplimiento de cifrado, privacidad y publicador antes de TestFlight.
5. **Pruebas físicas:** completar PF-01 a PF-24 con resultados reales en Android e iPhone. Es la puerta que falta.

## No verificado

APK `39dec9ea…` (descarga, SHA-256, contenido), build EAS, SQLCipher, SecureStore y biometría en dispositivo, letra grande, modo oscuro, TestFlight, Expo Doctor y exportaciones Metro (no repetidos aquí).
