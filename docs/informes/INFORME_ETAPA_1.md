# INFORME ETAPA 1 — Núcleo, libros, SQLite y primera versión instalable

## 1. Resumen

Se implementó el núcleo nativo de Cuadre para iOS y Android con Expo 57, React Native y TypeScript estricto. Los movimientos se guardan por libro en SQLite cifrado con SQLCipher, importes enteros, tasas enteras y borrado lógico. La interfaz incluye gastos, ingresos, balance por moneda y consolidado DOP, categorías, bloqueo del dispositivo e i18n es-DO. Las 81 pruebas automatizadas, TypeScript, Expo Doctor y el empaquetado Metro pasan. Las pruebas físicas y TestFlight siguen pendientes y no se declaran realizadas.

## 2. Qué se hizo

- Libros Personal y Negocio separados desde la base de datos hasta las agregaciones y pantallas.
- Movimientos manuales DOP/USD con tasa histórica, reembolsos, edición, cambio de categoría, borrado lógico y deshacer.
- Totales por categoría, gastos fijos/variables, ingresos y balance original DOP/USD más consolidado DOP.
- SQLite con migraciones numeradas hasta esquema v4, claves foráneas, restricciones monetarias e idempotencia mensual de recurrentes incluso tras borrado lógico.
- Tablas y repositorios iniciales para importaciones, filas de importación, recurrentes, presupuestos y ajustes.
- SQLCipher obligatorio; clave aleatoria de 256 bits en SecureStore y verificación de `PRAGMA cipher_version` antes de migrar.
- Bloqueo opcional con biometría o código del dispositivo; la navegación no se monta hasta conocer el estado seguro.
- Categorías iniciales propias para Personal y Negocio, más creación, archivo y restauración.
- Textos visibles centralizados con `i18n-js` y locale `es-DO`.
- Planes FREE/PRO centralizados mediante `can(feature)` e interruptor temporal de desarrollo.
- Configuración EAS para development, preview APK y production; proyecto Expo enlazado a `@marcosfeliz28/cuadre`.
- Se corrigieron los hallazgos R1, R2, R3, R5 y R6 de la revisión inicial y los hallazgos de seguridad/consistencia aceptados de la auditoría de Claude.

## 3. Archivos nuevos y modificados

- `app.json`: plataformas nativas, identificadores, permisos mínimos, plugins de SQLCipher/SecureStore/biometría y proyecto EAS.
- `eas.json`: perfiles development, preview APK y production.
- `app/_layout.tsx`: navegación, proveedores de datos y seguridad.
- `app/index.tsx`: entrada principal.
- `app/category/[id].tsx`: lista, creación, edición, cambio de categoría, eliminación y deshacer.
- `app/settings.tsx`: bloqueo y gestión de categorías.
- `src/domain/money.ts`: parseo estricto, tasas exactas en micros, conversión y redondeo entero.
- `src/domain/date.ts`: fecha local dominicana y validación de calendario.
- `src/domain/aggregates.ts`: agregaciones por libro, mes, categoría y moneda.
- `src/domain/types.ts`: contratos de la Etapa 1.
- `src/domain/entitlements.ts`: matriz FREE/PRO e interruptor de desarrollo.
- `src/data/migrations.ts`: esquema SQLite v1-v4.
- `src/data/database.ts`: apertura cifrada, validación SQLCipher y migraciones sin fallback.
- `src/data/repository.ts`: libros, categorías y movimientos.
- `src/data/futureRepositories.ts`: contratos persistentes de importación, recurrentes, presupuesto y ajustes.
- `src/data/seed.ts`: libros y categorías iniciales por libro.
- `src/context/AppDataContext.tsx`: coordinación de persistencia y estado visible.
- `src/context/SecurityContext.tsx`: bloqueo fail-closed y retorno desde segundo plano.
- `src/features/home/HomeScreen.tsx`: selector de libro/mes, pestañas, gráfico y balances.
- `src/features/transactions/TransactionModal.tsx`: formulario DOP/USD y reembolsos.
- `src/components/DonutChart.tsx`, `src/components/ErrorState.tsx`: visualización y error bloqueante.
- `src/i18n/index.ts`: catálogo es-DO.
- `tests/money.test.ts`: dinero, tasas, límite máximo y regresiones R1/R2.
- `tests/database.test.ts`: custodia de clave, no sobrescritura y reintento seguro.
- `tests/repository.test.ts`: atomicidad, categorías archivadas y aislamiento por libro.
- `tests/aggregates.test.ts`: libros, meses, categorías, monedas y fechas imposibles.
- `tests/migrations.test.ts`: ejecución real del SQL en `node:sqlite` y restricciones.
- `tests/architecture.test.ts`: esquema y permisos FREE/PRO.
- `tests/fixtures/README.md`: ubicación reservada para casos anonimizados aportados por Marcos.
- `README.md`: comandos locales y EAS.
- `AGENTS.md`, `docs/DECISIONES_V3_2.md`, `docs/REPARTO_TRABAJO.md`: reglas, decisiones y reparto con Claude.

## 4. Decisiones tomadas y librerías elegidas

- `expo@57.0.29` / `react-native@0.86.3`: base nativa única para iOS y Android y compilación iOS desde Windows mediante EAS.
- `expo-sqlite@57.0.4`: persistencia local; plugin compilado con `useSQLCipher: true`. Riesgo: SQLCipher no funciona en Expo Go, por lo que se bloquea si `cipher_version` no está disponible.
- `expo-secure-store@57.0.4`: custodia de la clave local. Se deshabilitó Android Auto Backup para evitar restaurar una base sin su clave.
- `expo-local-authentication@57.0.3`: biometría con alternativa al código seguro del dispositivo. Requiere prueba física.
- `expo-router@57.0.27`: navegación basada en archivos.
- `react-native-svg@15.15.4`: gráfico de anillo sin motor web.
- `i18n-js@4.5.4` + `expo-localization@57.0.2`: interfaz es-DO preparada para traducción.
- `expo-crypto@57.0.4`: generación de clave aleatoria; no se utiliza IA ni servicio remoto.
- EAS pertenece provisionalmente a `marcosfeliz28`, igual que GitHub. Esto no decide el publicador final de las tiendas.
- Implementación monetaria corregida: `rateToMicros` acepta hasta seis decimales y es independiente de `parseAmountToMinor`; `formatRateMicros` conserva exactamente la tasa histórica.

## 5. Pruebas

Entorno: Windows, Node `v24.21.0`, npm `12.2.0`.

### Jest

- Comando ejecutado: `npm test -- --runInBand`
- Salida real:

```text
PASS tests/migrations.test.ts
PASS tests/money.test.ts
PASS tests/architecture.test.ts
PASS tests/aggregates.test.ts

Test Suites: 6 passed, 6 total
Tests:       81 passed, 81 total
Snapshots:   0 total
Time:        4.121 s
Ran all test suites.
```

Las pruebas monetarias cubren formatos DOP/USD, agrupadores, rechazo de negativos y texto mezclado, conversión con enteros, redondeo mitad hacia arriba, reembolsos, tasas de hasta seis decimales y la regresión US$10 × 60 = 60,000 centavos DOP después de editar sin cambiar la tasa.

### TypeScript

- Comando ejecutado: `npm run typecheck`
- Salida real:

```text
> cuadre@1.0.0 typecheck
> tsc --noEmit
```

Código de salida: `0`.

### Expo Doctor

- Comando ejecutado: `npm run doctor`
- Salida real:

```text
Running 21 checks on your project...
21/21 checks passed. No issues detected!
```

### Empaquetado JavaScript Android

- Comando ejecutado: `npx expo export --platform android --output-dir dist-validation`
- Resultado real: `Android Bundled`, 1,706 módulos, bundle Hermes de 3.6 MB, código de salida `0`.

### Empaquetado JavaScript iOS

- Comando ejecutado: `npx expo export --platform ios --output-dir dist-validation-ios`
- Resultado real: `iOS Bundled`, 1,581 módulos, bundle Hermes de 3.4 MB, código de salida `0`.

### EAS Build Android

- Proyecto: `https://expo.dev/accounts/marcosfeliz28/projects/cuadre`
- Build previo de configuración, no candidato: `0bf0d27d-c0f4-4c97-aff5-f565c9e4ec11` (`0d98163`), finalizado pero descartado por ser anterior a las correcciones.
- Build corregido anterior: `8319923b-8918-4e7a-b885-d0e75cb32f62` (`4b286d0`), finalizado pero reemplazado tras la auditoría de Claude.
- Build candidato final: `04b1400a-2c5a-4ad5-8a16-6bbe539a0b8b` (`1eff60f`).
- Estado: **FINISHED**, completado el 15 de octubre de 2026 a las 07:39:37 UTC, sin error de compilación.
- APK candidato final: `https://expo.dev/artifacts/eas/9ItxxGsmmUZ9l7Kbqh-hO4j1wET1Ef9fz8-Jv0_2Iuw.apk`.

## 6. Qué NO se hizo o quedó pendiente

- Instalar y ejecutar el APK corregido en un Android físico.
- Probar persistencia, modo avión, SQLCipher real, clave incorrecta, bloqueo, letra grande y modo oscuro en dispositivo.
- Generar y probar TestFlight; requiere cuenta Apple Developer activa y credenciales de firma.
- Elegir si el publicador final será persona o empresa y confirmar `com.marcosfeliz.cuadre` antes de tienda.
- Resolver advertencias de `npm audit`: 41 vulnerabilidades transitivas de producción reportadas; la solución automática propuesta fuerza versiones incompatibles (por ejemplo Expo 44), por lo que no se aplicó `--force`.
- Etapas 2–8. Las ramas remotas `claude/*` ya existen, pero sus módulos puros no se integraron en Etapa 1: primero deben someterse a diff completo, pruebas y typecheck al llegar a cada etapa.
- Revisión final de ChatGPT Nube sobre `1eff60f` y este informe actualizado.

## 7. Desviaciones de GUIA.md

- `docs/DECISIONES_V3_2.md` prevalece: `ImportRow` existe; presupuestos se guardan en DOP base; palabras clave pueden repetirse entre flujos con confirmación posterior; no hay IA en el lanzamiento inicial.
- La guía original dice que las palabras clave no pueden repetirse entre flujos; se sigue la corrección v3.2 que permite la repetición contextual.
- El identificador `com.marcosfeliz.cuadre` y propietario EAS son provisionales hasta la decisión del publicador.
- TestFlight y prueba física no se marcan como entregados.

## 8. Riesgos conocidos

- La verificación `PRAGMA cipher_version` es fail-closed, pero su funcionamiento real debe comprobarse instalando el build nativo; Jest usa SQLite estándar y no acredita SQLCipher.
- SecureStore y biometría necesitan casos físicos de error/cancelación. El código no monta navegación si falla la lectura inicial del estado.
- Dependencias transitivas actuales presentan avisos de seguridad y deprecación; actualizar fuera de las versiones compatibles con Expo puede romper el build.
- El APK interno expira según la política de EAS; no sustituye una distribución de tienda.
- No se ha hecho QA visual sistemático con tamaños de letra grandes ni modo oscuro.

## 9. Cómo instalar en el teléfono

### Android

1. Abrir el [APK candidato final](https://expo.dev/artifacts/eas/9ItxxGsmmUZ9l7Kbqh-hO4j1wET1Ef9fz8-Jv0_2Iuw.apk).
2. Descargar el archivo y confirmar que Android identifica el paquete `com.marcosfeliz.cuadre`.
3. En Android, autorizar temporalmente la instalación desde el navegador si el sistema lo solicita.
4. Instalar Cuadre. No usar Expo Go: SQLCipher y la autenticación nativa requieren este build.

Para regenerarlo desde Windows:

```powershell
npm install
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

### iPhone / TestFlight

Con Apple Developer activo y acceso autorizado:

```powershell
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production
```

Marcos debe completar cualquier autenticación de Apple, aceptar acuerdos pendientes e instalar desde TestFlight. Codex no solicita ni almacena contraseñas.

## 10. Pruebas manuales para Marcos

- [ ] Crear un gasto en RD$ y otro de US$10 con tasa 60; comprobar RD$600 equivalentes.
- [ ] Editar solo descripción y luego categoría del movimiento USD; conservar monto, tasa y equivalente.
- [ ] Pegar `-100`, `abc200` y fechas imposibles; mostrar error y no guardar.
- [ ] Cambiar entre Personal y Negocio; comprobar que los datos no se mezclan.
- [ ] Cerrar la app por completo y reabrir; comprobar persistencia.
- [ ] Activar modo avión y repetir creación, edición y balance.
- [ ] Eliminar y deshacer un movimiento; recuperar exactamente los totales previos.
- [ ] Activar bloqueo, reabrir y volver desde segundo plano; cancelar no debe mostrar contenido.
- [ ] Comprobar que el build nativo abre con SQLCipher y que Expo Go muestra un error bloqueante.
- [ ] Probar letra grande del sistema y modo oscuro; nada debe cortarse.
- [ ] Repetir los casos aplicables en iPhone mediante TestFlight.

## Evidencia de versión y revisión

- Commit de implementación corregida: `e6eb0ce`.
- Commit de correcciones tras auditoría de Claude: `1eff60fbecdba4ff0a5411c6eb9862ddc4142763`.
- Commit base corregido del primer build EAS: `4b286d0d95dc94ea7be8a83f808d9b702dc30bac` (APK ya reemplazado).
- Revisión independiente inicial: `docs/revisiones/REVISION_ETAPA_1.md` sobre `a3f2774`.
- Correcciones: R1 tasa exacta; R2 parser estricto; R3 bloqueo fail-closed; R5 calendario real; R6 comprobación de SQLCipher.
- Revisión de la auditoría de Claude: `docs/revisiones/REVISION_CLAUDE_ETAPA_1.md`.
- Licencia propietaria aislada: `a3f2774`.
- Repositorio privado: `https://github.com/marcosfeliz28/cuadre`.
