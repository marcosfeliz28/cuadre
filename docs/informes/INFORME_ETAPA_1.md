# INFORME ETAPA 1 — Núcleo, libros, SQLite y primera versión instalable

## 1. Resumen

Se implementó el núcleo nativo de Cuadre para iOS y Android con Expo 57, React Native y TypeScript estricto. Los movimientos se guardan por libro en SQLite cifrado con SQLCipher, importes enteros, tasas enteras y borrado lógico. La interfaz incluye gastos, ingresos, balance por moneda y consolidado DOP, categorías, bloqueo del dispositivo e i18n es-DO. Sobre `ca9f239` pasan 111 pruebas y TypeScript; Expo Doctor pasa 20/21 y registra dos desfases de parche que no se actualizaron sin autorización. Las pruebas físicas, un binario con M1/M2 y TestFlight siguen pendientes y no se declaran realizadas.

## 2. Qué se hizo

- Libros Personal y Negocio separados desde la base de datos hasta las agregaciones y pantallas.
- Movimientos manuales DOP/USD con tasa histórica, reembolsos, edición, cambio de categoría, borrado lógico y deshacer.
- Totales por categoría, gastos fijos/variables, ingresos y balance original DOP/USD más consolidado DOP.
- SQLite con migraciones numeradas hasta esquema v7, claves foráneas, restricciones monetarias e idempotencia mensual de recurrentes incluso tras borrado lógico, sin eliminar historial legado y permitiendo editar su fila activa.
- Tablas y repositorios iniciales para importaciones, filas de importación, recurrentes, presupuestos y ajustes.
- SQLCipher obligatorio; clave aleatoria de 256 bits en SecureStore y verificación de `PRAGMA cipher_version` antes de migrar.
- Bloqueo opcional con biometría o código del dispositivo; la navegación no se monta hasta conocer el estado seguro.
- Categorías iniciales propias para Personal y Negocio, más creación, archivo y restauración.
- Textos visibles centralizados con `i18n-js` y locale `es-DO`.
- Planes FREE/PRO centralizados: el historial de Negocio siempre es legible, las escrituras Pro se restringen y los perfiles EAS internos tienen un desbloqueo explícito que producción desactiva.
- Configuración EAS para development, preview APK y production; proyecto Expo enlazado a `@marcosfeliz28/cuadre`.
- Se corrigieron los hallazgos R1–R12 aceptados de las revisiones independientes de ChatGPT Nube y Claude; R7 y R8 se reforzaron tras la revisión incremental de `e51aeb9`, y ChatGPT Nube aprobó técnicamente el código final `839e2b3`.
- M1/M2: los montos con un único separador y tres cifras se rechazan por ambiguos; el aviso ofrece ejemplos válidos para miles y decimales, y la recarga del importe editable usa aritmética entera en `money.ts`.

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
- `src/data/migrations.ts`: esquema SQLite v1-v7.
- `src/data/database.ts`: apertura cifrada, validación SQLCipher y migraciones sin fallback.
- `src/data/repository.ts`, `src/data/writeQueue.ts`: libros, categorías, movimientos y serialización compartida de todas las escrituras.
- `src/data/futureRepositories.ts`: contratos persistentes de importación, recurrentes, presupuesto y ajustes.
- `src/data/seed.ts`: libros y categorías iniciales por libro.
- `src/context/AppDataContext.tsx`, `src/context/refreshSelection.ts`: coordinación de persistencia y rechazo de resultados obsoletos al cambiar libro o mes.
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
- `tests/architecture.test.ts`, `tests/refreshSelection.test.ts`, `tests/futureRepositories.test.ts`: esquema, permisos, carreras de refresco y versión aplicada.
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

Evidencia vigente completa: [`evidencias/etapa-1-ca9f239/SALIDAS.md`](evidencias/etapa-1-ca9f239/SALIDAS.md), ejecutada sobre `ca9f239adcd75d9c50f9b409778b9902d8ce9590`.

### Jest

- Comando ejecutado: `npm test`
- Salida real:

```text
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

Las pruebas monetarias cubren formatos DOP/USD, agrupadores, rechazo de negativos y texto mezclado, montos ambiguos con su guía de corrección, formato editable entero, conversión con enteros, redondeo mitad hacia arriba, reembolsos, tasas de hasta seis decimales y la regresión US$10 × 60 = 60,000 centavos DOP después de editar sin cambiar la tasa. La ejecución dirigida de dinero y arquitectura pasa 68/68.

### TypeScript

- Comando ejecutado: `npm run typecheck`
- Salida real:

```text
npm notice run cuadre@1.0.0 typecheck
npm notice run tsc --noEmit
EXIT_CODE=0
```

Código de salida: `0`.

### Expo Doctor

- Comando ejecutado: `npm run doctor`
- Salida real:

```text
Running 21 checks on your project...
20/21 checks passed. 1 checks failed.

✖ Check that packages match versions required by installed Expo SDK
package      expected  found
expo         ~57.0.30  57.0.29
expo-router  ~57.0.28  57.0.27

EXIT_CODE=1
```

No se modificaron ni excluyeron dependencias en el alcance autorizado de M1/M2. El resultado no se presenta como Doctor verde.

### Empaquetado JavaScript Android (evidencia histórica)

- Comando ejecutado: `npx expo export --platform android --output-dir dist-validation`
- Resultado real: `Android Bundled`, 1,708 módulos, bundle Hermes de 3.7 MB, código de salida `0`.
- Alcance: ejecución anterior sobre el código aprobado `839e2b3`; no se repitió sobre `ca9f239` y no acredita M1/M2.

### Empaquetado JavaScript iOS (evidencia histórica)

- Comando ejecutado: `npx expo export --platform ios --output-dir dist-validation-ios`
- Resultado real: `iOS Bundled`, 1,583 módulos, bundle Hermes de 3.4 MB, código de salida `0`.
- Alcance: ejecución anterior sobre el código aprobado `839e2b3`; no se repitió sobre `ca9f239` y no acredita M1/M2.

### EAS Build Android

- Proyecto: `https://expo.dev/accounts/marcosfeliz28/projects/cuadre`
- Build previo de configuración, no candidato: `0bf0d27d-c0f4-4c97-aff5-f565c9e4ec11` (`0d98163`), finalizado pero descartado por ser anterior a las correcciones.
- Build corregido anterior: `8319923b-8918-4e7a-b885-d0e75cb32f62` (`4b286d0`), finalizado pero reemplazado tras la auditoría de Claude.
- Build `04b1400a-2c5a-4ad5-8a16-6bbe539a0b8b` (`1eff60f`): **RECHAZADO** tras descubrirse R7, porque las transacciones exclusivas abrían una conexión SQLCipher sin clave.
- Build `90485463-a4c9-41d2-8be6-051a18d65eb8` (`e51aeb9`): **CANCELADO Y RECHAZADO** después de la revisión incremental que detectó R7/R8 incompletos y R12.
- Build técnicamente aprobado con cambios: `a1a2fb28-dd2d-489e-a4e7-83df1e090ef4` (`f47abf794bdc43ba0afe04cba4a341ae1567c3a6`), reemplazado para cerrar el caso legado restante de R12.
- Build candidato previo: `39dec9ea-2021-4b86-865a-6c2043d858d1`, generado después de la aprobación técnica independiente del código `839e2b33592507350155b6d23be6b451170d1de2` y desde el commit documental `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`. No contiene M1/M2 y queda reemplazado para la aprobación final.
- Estado: **FINISHED**, completado el 15 de octubre de 2026 a las 09:02:07 UTC.
- APK histórico de ese build: `https://expo.dev/artifacts/eas/4MOlyvcSWac0U6CmqAkSt9FLbS5i-sGE5OxnO0qLuFE.apk`. Se conserva solo como antecedente y no debe usarse para aprobar la versión actual.
- Verificación desde PC realizada el 15 de octubre de 2026: redirecciones seguidas hasta HTTP `200`, tipo `application/octet-stream`, longitud `131948267` bytes y nombre final `application-39dec9ea-2021-4b86-865a-6c2043d858d1.apk`.
- Descarga completa verificada: SHA-256 `69D81045B423F65C3FD2ACFB4D779FA083E2823EE8A39E833E829E4FE966A585`; contenedor APK/ZIP legible con 1,319 entradas, `AndroidManifest.xml`, `classes.dex` y 100 bibliotecas nativas `.so`.

## 6. Qué NO se hizo o quedó pendiente

- Instalar y ejecutar el APK corregido en un Android físico.
- Probar persistencia, modo avión, SQLCipher real, clave incorrecta, bloqueo, letra grande y modo oscuro en dispositivo.
- Generar y probar TestFlight; requiere cuenta Apple Developer activa y credenciales de firma.
- Elegir si el publicador final será persona o empresa y confirmar `com.marcosfeliz.cuadre` antes de tienda.
- Resolver advertencias de `npm audit`: 41 vulnerabilidades transitivas de producción reportadas; la solución automática propuesta fuerza versiones incompatibles (por ejemplo Expo 44), por lo que no se aplicó `--force`.
- Etapas 2–8. Las ramas remotas `claude/*` ya existen, pero sus módulos puros no se integraron en Etapa 1: primero deben someterse a diff completo, pruebas y typecheck al llegar a cada etapa.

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

1. Esperar a que se publique el nuevo candidato con build EAS, commit fuente y SHA-256 identificados; actualmente figura `PENDIENTE`.
2. No usar el APK histórico `39dec9ea-2021-4b86-865a-6c2043d858d1` para aprobar M1/M2 ni completar el protocolo vigente.
3. Cuando exista el candidato vigente, descargarlo y confirmar que Android identifica el paquete `com.marcosfeliz.cuadre`.
4. Autorizar temporalmente la instalación desde el navegador si Android lo solicita e instalar Cuadre. No usar Expo Go: SQLCipher y la autenticación nativa requieren un build nativo.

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

Registro obligatorio de resultados: [protocolo físico de Etapa 1](../revisiones/evidencias/etapa-1-pruebas-fisicas/PROTOCOLO.md) (PF-01 a PF-24). Incluye resultados separados por dispositivo/artefacto, controles técnicos preparados por PC y registro iPhone/TestFlight. La revisión de su cobertura es solo documental: todos los casos siguen pendientes; no cierra la etapa ni sustituye la auditoría externa final. Esta lista resumida no sustituye completar cada caso y variante con resultado real y evidencia.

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

- Commit de implementación corregida inicial: `e6eb0ce`.
- Commit de correcciones tras auditoría de Claude: `1eff60fbecdba4ff0a5411c6eb9862ddc4142763`.
- Commit de código aprobado técnicamente por ChatGPT Nube: `839e2b33592507350155b6d23be6b451170d1de2`.
- Commit de la revisión aprobatoria y fuente exacta del APK histórico anterior: `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`.
- Commit de M1/M2: `4f78a39cdfcea07dc53f5537cda8ab9631d671cb`; precisión del aviso y evidencia vigente: `ca9f239adcd75d9c50f9b409778b9902d8ce9590`.
- Commit base corregido del primer build EAS: `4b286d0d95dc94ea7be8a83f808d9b702dc30bac` (APK ya reemplazado).
- Revisión independiente actual: `docs/revisiones/REVISION_ETAPA_1.md`; aprobó con cambios M1/M2 en `4f78a39`, solicitó esta evidencia y mantiene abiertas las demás puertas de la Etapa 1.
- Correcciones: R1 tasa exacta; R2 parser estricto; R3 bloqueo fail-closed; R5 calendario real; R6 comprobación de SQLCipher.
- Revisión incremental `e1ac588`: rechazó `e51aeb9` por serialización incompleta del sembrado, falta de lectura al cambiar selección y trigger no idempotente.
- Correcciones R7–R12: misma conexión SQLCipher con cola única compartida por migración, sembrado, repositorios actuales y futuros; nueva lectura por libro/mes con descarte de obsoletas; historial de Negocio visible con escrituras separadas; migración v3 preservada; versión tomada de `schema_migrations`; upsert recurrente propio permitido sin liberar la reserva.
- Revisión de la auditoría de Claude: `docs/revisiones/REVISION_CLAUDE_ETAPA_1.md`.
- Licencia propietaria aislada: `a3f2774`.
- Repositorio privado: `https://github.com/marcosfeliz28/cuadre`.
