# Salidas de comprobación — Etapa 1 M1/M2

Fecha: 18 de octubre de 2026.

Commit comprobado: `ca9f239adcd75d9c50f9b409778b9902d8ce9590`.

Entorno:

```text
Windows NT 10.0.26300.0
PowerShell 7.6.5
Node v24.21.0
npm 12.2.0
```

El checkout estaba limpio al ejecutar estas comprobaciones. Las salidas siguientes fueron capturadas sobre el commit indicado, antes del commit documental que incorpora este archivo.

## Pruebas dirigidas de dinero y arquitectura

Comando:

```powershell
npx jest --runInBand tests/money.test.ts tests/architecture.test.ts
```

Salida real:

```text
npm notice run cuadre@1.0.0 npx
npm notice run jest --runInBand tests/money.test.ts tests/architecture.test.ts
PASS tests/money.test.ts
PASS tests/architecture.test.ts

Test Suites: 2 passed, 2 total
Tests:       68 passed, 68 total
Snapshots:   0 total
Time:        1.036 s, estimated 8 s
Ran all test suites matching /tests\\money.test.ts|tests\\architecture.test.ts/i.
EXIT_CODE=0
```

## Suite completa

Comando:

```powershell
npm test
```

Salida real:

```text
npm notice run cuadre@1.0.0 test
npm notice run jest --runInBand
PASS tests/money.test.ts
PASS tests/database.test.ts
PASS tests/repository.test.ts
PASS tests/migrations.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/aggregates.test.ts
PASS tests/refreshSelection.test.ts
PASS tests/architecture.test.ts

Test Suites: 8 passed, 8 total
Tests:       111 passed, 111 total
Snapshots:   0 total
Time:        1.964 s, estimated 10 s
Ran all test suites.
EXIT_CODE=0
```

## TypeScript

Comando:

```powershell
npm run typecheck
```

Salida real:

```text
npm notice run cuadre@1.0.0 typecheck
npm notice run tsc --noEmit
EXIT_CODE=0
```

## Expo Doctor

Comando:

```powershell
npm run doctor
```

Salida real:

```text
npm notice run cuadre@1.0.0 doctor
npm notice run npx expo-doctor
npm notice run cuadre@1.0.0 npx
npm notice run expo-doctor
Running 21 checks on your project...
20/21 checks passed. 1 checks failed. Possible issues detected:
Use the --verbose flag to see more details about passed checks.

✖ Check that packages match versions required by installed Expo SDK

🔧 Patch version mismatches
package      expected  found
expo         ~57.0.30  57.0.29
expo-router  ~57.0.28  57.0.27

Changelogs:
- expo-router → https://github.com/expo/expo/blob/sdk-57/packages/expo-router/CHANGELOG.md

2 packages out of date.
Advice:
Use 'npx expo install --check' to review and upgrade your dependencies.
To ignore specific packages, add them to "expo.install.exclude" in package.json. Learn more: https://expo.fyi/dependency-validation

1 check failed, indicating possible issues with the project.
EXIT_CODE=1
```

No se actualizaron ni excluyeron paquetes: la autorización de esta entrega se limita a M1/M2. El fallo de Doctor queda registrado, no ocultado.
