# Salidas reales — auditoría final de Etapa 1

- Código ejecutado: master a3817489027343433004641c6223a7cf799898f1 (árbol de trabajo en rama claude/audit-etapa1, cuya única diferencia es docs/auditorias/)
- Cabecera de la rama al ejecutar: 404d47e0f379f0632bb1cb3e24359288b82ad14e
- Entorno: Linux 6.18.44-fc-v114; Node v22.22.0; npm 10.9.4. Distinto del entorno del informe de Codex (Windows, Node 24.21.0, npm 12.2.0).

## 1. git diff --stat 839e2b3 a381748 -- src app tests app.json eas.json package.json package-lock.json
```text
exit code: 0
```

## 2. git diff --stat 4bbb616 a381748 (mismos rutas)
```text
exit code: 0
```

## 3. npx tsc --noEmit
```text
exit code: 0
```

## 4. npx jest --runInBand --testPathIgnorePatterns /.claude/
```text
(node:273) ExperimentalWarning: SQLite is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS tests/repository.test.ts
PASS tests/money.test.ts
PASS tests/database.test.ts
PASS tests/migrations.test.ts
PASS tests/aggregates.test.ts
PASS tests/architecture.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/refreshSelection.test.ts

Test Suites: 8 passed, 8 total
Tests:       93 passed, 93 total
Snapshots:   0 total
Time:        1.618 s, estimated 2 s
Ran all test suites.
exit code: 0
```

## 5. grep -rnE "console\\." src app
```text
exit code: 1 (1 = sin coincidencias)
```

## 6. grep -rnE "toFixed|Math\\.(round|floor|ceil)" src app
```text
src/features/transactions/TransactionModal.tsx:37:    setAmount(initial ? (initial.amountMinor / 100).toFixed(2) : '');
src/features/home/HomeScreen.tsx:74:              <View style={styles.cardRow}><Text style={styles.movements}>{t('home.movements', { count: categoryTotal?.transactionCount ?? 0 })}</Text><Text style={styles.movements}>{Math.round(percentage * 100)}%</Text></View>
src/domain/money.ts:79:  const whole = Math.floor(fxRateMicros / RATE_SCALE);
exit code: 0
```

## 7. npm audit --omit=dev (resumen; salida completa en npm-audit.json)
```text
  node_modules/xcode
    @expo/config-plugins  *
    Depends on vulnerable versions of xcode
    node_modules/@expo/config-plugins
      @expo/config  <=0.0.1-canary-20240418-8d74597 || >=3.3.23-alpha.0
      Depends on vulnerable versions of @expo/config-plugins
      node_modules/@expo/config
        @expo/local-build-cache-provider  *
        Depends on vulnerable versions of @expo/config
        node_modules/@expo/local-build-cache-provider
      @expo/inline-modules  >=0.0.2-canary-20260409-6fc2991
      Depends on vulnerable versions of @expo/config-plugins
      node_modules/@expo/inline-modules
      @expo/prebuild-config  *
      Depends on vulnerable versions of @expo/config
      Depends on vulnerable versions of @expo/config-plugins
      node_modules/@expo/prebuild-config

41 vulnerabilities (15 moderate, 26 high)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force
exit code: 1
```
