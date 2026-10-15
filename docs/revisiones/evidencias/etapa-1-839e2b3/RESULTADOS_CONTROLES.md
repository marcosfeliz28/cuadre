# Salidas reales del revisor — Etapa 1, 839e2b3

Commit: `839e2b33592507350155b6d23be6b451170d1de2`.
Base: `f47abf794bdc43ba0afe04cba4a341ae1567c3a6`.
Fecha: 15 de octubre de 2026. Linux, Node `v24.19.0`, npm `11.9.0`.
Dependencias: `npm ci --ignore-scripts --no-audit --no-fund`, exit 0, 859 paquetes.

Son ejecuciones de ChatGPT Nube sobre el checkout indicado, con IO controlado donde lo explica el harness. Las exportaciones son JavaScript/Hermes; no son APK, IPA ni pruebas físicas. Los avisos de color y de deprecación se conservan.

## `npm test -- --runInBand`

Código de salida: `0`.

```text

> cuadre@1.0.0 test
> jest --runInBand --runInBand

PASS tests/migrations.test.ts
PASS tests/repository.test.ts
PASS tests/aggregates.test.ts
PASS tests/database.test.ts
PASS tests/money.test.ts
PASS tests/architecture.test.ts
PASS tests/futureRepositories.test.ts
PASS tests/refreshSelection.test.ts

Test Suites: 8 passed, 8 total
Tests:       93 passed, 93 total
Snapshots:   0 total
Time:        3.453 s
Ran all test suites.
```

## `npm run typecheck`

Código de salida: `0`.

```text

> cuadre@1.0.0 typecheck
> tsc --noEmit
```

## `NODE_USE_ENV_PROXY=1 npx expo-doctor`

Código de salida: `0`.

```text
Running 21 checks on your project...
21/21 checks passed. No issues detected!
```

## `NODE_USE_ENV_PROXY=1 CI=1 npx expo export --platform all --output-dir /workspace/cuadre-audit-839e2b3/export`

Código de salida: `0`.

```text
Starting Metro Bundler

| (node:5567) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
| (Use `node --trace-warnings ...` to show where the warning was created)
| (node:5567) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
| (Use `node --trace-warnings ...` to show where the warning was created)
| (node:5567) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
| (Use `node --trace-warnings ...` to show where the warning was created)
iOS Bundled 9220ms node_modules/expo-router/entry.js (1274 modules)
Android Bundled 16358ms node_modules/expo-router/entry.js (1708 modules)

› Assets (53):
node_modules/@expo-google-fonts/material-symbols/400Regular/MaterialSymbols_400Regular.ttf (971KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/AntDesign.ttf (130KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Entypo.ttf (66KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/EvilIcons.ttf (13KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf (56KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome.ttf (166KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome5_Brands.ttf (134KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome5_Regular.ttf (34KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome5_Solid.ttf (203KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome6_Brands.ttf (209KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome6_Regular.ttf (68KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome6_Solid.ttf (424KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Fontisto.ttf (314KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Foundation.ttf (57KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf (390KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf (1.3MB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialIcons.ttf (357KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Octicons.ttf (69KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/SimpleLineIcons.ttf (54KB)
node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Zocial.ttf (26KB)
node_modules/expo-router/assets/arrow_down.png (9.5KB)
node_modules/expo-router/assets/arrow_right.xml (307B)
node_modules/expo-router/assets/checkmark.xml (312B)
node_modules/expo-router/assets/error.png (469B)
node_modules/expo-router/assets/file.png (138B)
node_modules/expo-router/assets/forward.png (188B)
node_modules/expo-router/assets/pkg.png (364B)
node_modules/expo-router/assets/react-navigation/elements/back-icon-mask.png (653B)
node_modules/expo-router/assets/react-navigation/elements/back-icon.png (8 variations | 359B)
node_modules/expo-router/assets/react-navigation/elements/clear-icon.png (4 variations | 425B)
node_modules/expo-router/assets/react-navigation/elements/close-icon.png (4 variations | 235B)
node_modules/expo-router/assets/react-navigation/elements/search-icon.png (7 variations | 592B)
node_modules/expo-router/assets/sitemap.png (465B)
node_modules/expo-router/assets/unmatched.png (4.8KB)

› ios bundles (1):
_expo/static/js/ios/entry-670315e355d65e6dc857d78d001ef643.hbc (3.4MB)

› android bundles (1):
_expo/static/js/android/entry-59f47197305373387a72fb296db1d07b.hbc (3.7MB)

› Files (1):
metadata.json (5.8KB)

Exported: /workspace/cuadre-audit-839e2b3/export
```

## `node docs/revisiones/evidencias/etapa-1-839e2b3/verify-incremental.cjs`

Código de salida: `0`.

```text
permissions: {"profile":"preview","read":true,"writePersonal":true,"writeBusiness":true,"writeBusinessPro":true}
permissions: {"profile":"production","read":true,"writePersonal":true,"writeBusiness":false,"writeBusinessPro":true}
react-test-renderer is deprecated. See https://react.dev/warnings/react-test-renderer
after_select_business: {"activeLedger":"business","activeMonth":"2026-10","rows":["business/2026-10"],"reads":["personal/2026-10","business/2026-10"],"loading":false}
after_select_november: {"activeLedger":"business","activeMonth":"2026-11","rows":["business/2026-11"],"reads":["personal/2026-10","business/2026-10","business/2026-11"],"loading":false}
old_write_refresh_uses_current_selection: {"activeLedger":"personal","activeMonth":"2026-11","rows":["personal/2026-11"],"reads":["personal/2026-10","business/2026-10","business/2026-11","business/2026-11","personal/2026-11","personal/2026-11"],"loading":false}
selection_changed_during_pending_read: {"activeLedger":"personal","activeMonth":"2026-12","rows":["personal/2026-12"],"reads":["personal/2026-10","business/2026-10","business/2026-11","business/2026-11","personal/2026-11","personal/2026-11","personal/2026-11","personal/2026-12"],"loading":false}
repository_mixed_writers: serialized, 3 rows, category archived
seed_reentry_during_save: {"seedError":null,"saveError":null,"persisted":1}
queue_after_rejected_write: next save fulfilled
v3_to_v7: both legacy rows and every field preserved; new duplicate and conflicting restore rejected
legacy_active_same_id_upsert: fulfilled, both rows and all other fields preserved
old_v4_to_v7: row and every field preserved
recurring_same_id_upsert: fulfilled; different id rejected
settings_schema_version: {"applied":7,"obsoleteSetting":999,"result":7}
settings_seed_upsert_concurrent: all fulfilled
old_v5_trigger_to_v7: formerly rejected own upsert now fulfilled
historical_v6_to_v7: old failure reproduced; both full rows preserved; active/deleted own edits pass
v7_reservation_guards: new id, occupied-key upsert/direct update, conflicting upsert/direct restore rejected; history unchanged
react-test-renderer is deprecated. See https://react.dev/warnings/react-test-renderer
provider_linked_edit: batchId, recurringId/month, rowHash, deletedAt, source, createdAt and USD10/rate60/DOP600 preserved in SQLite
839E2B3_INCREMENTAL_CORRECTIONS_VERIFIED
```
