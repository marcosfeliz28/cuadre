# REVISIÓN INDEPENDIENTE INCREMENTAL — Etapa 1, cierre M1M2-E1/E2

Fecha: 18 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad y alcance

- Rama predeterminada resuelta mediante GitHub: **master**.
- **Commit del informe consultado: `6fc44efa707eca7c224067a20e9815b52297c380`**, padre `ca9f239adcd75d9c50f9b409778b9902d8ce9590`.
- **Código evaluado: `ca9f239adcd75d9c50f9b409778b9902d8ce9590`**, padre/base de comparación `ee14700b73e2ff524c77e5c3e129790984f5da39`.
- **Informe: `docs/informes/INFORME_ETAPA_1.md`, blob `a8683ca5af791409eb56bc1458e610ed12f8c383`.** Sustituye el blob anterior `efd34d9561541702af1fc3e4e1cb4b131c190c3a`.
- Salidas PC: [SALIDAS.md](../informes/evidencias/etapa-1-ca9f239/SALIDAS.md), blob `1a48394af9dc6c742d5d3735201e4e6b851f9dac`, checkout declarado exacto `ca9f239adcd75d9c50f9b409778b9902d8ce9590`.
- Solicitud expresa de Marcos y [comentario 6252540820](https://github.com/marcosfeliz28/cuadre/issues/2#issuecomment-6252540820), versión `2026-10-18T16:52:49Z`. La revisión no autoriza modificar producto/dependencias, integrar Claude, compilar ni avanzar de etapa.
- AGENTS, GUIA, SISTEMA y DECISIONES_V3_2 se leyeron en el commit consultado; mantienen respectivamente blobs `e0bfc708d42164db1c0fdbab65f2b87c96a8d75b`, `0cbddc2b04ce82fc5cf36fc27afde1ee6b5afdce`, `e4125c9e3776a33a395160b63ba0404300e71c68` y `0240977cb42df54b5b69530fbb0e5af5b56bbad0`.
- Antecedente íntegro: [revisión M1/M2 anterior](https://github.com/marcosfeliz28/cuadre/blob/ee14700b73e2ff524c77e5c3e129790984f5da39/docs/revisiones/REVISION_ETAPA_1.md). Conserva las revisiones, harness y aprobaciones históricas de 839e2b3/4bbb616; no se atribuyen sus ejecuciones a esta versión.

## 1. Veredicto

**APROBAR CON CAMBIOS la entrega incremental exacta de ca9f239 + 6fc44ef. M1M2-E1 y M1M2-E2 quedan CERRADOS.** Se acepta técnicamente la corrección del aviso y su regresión, y se verifica la entrega de evidencia PC vinculada a ese código. Persisten una contradicción documental sobre el APK y el check de Doctor fallido.

**Etapa 1 ABIERTA.** Esta aprobación incremental no equivale a aprobación final de toda la etapa ni habilita Etapas 2/3, integración o cambios de paquetes. No hay un nuevo CRÍTICO o ALTO demostrado en este diff.

## 2. Diff y comprobación de las correcciones

[Diff completo ca9f239](evidencias/etapa-1-6fc44ef/DIFF_CA9.patch): dos archivos, **+8/-1**; cambia solamente el texto del error en money.ts y añade dos casos parametrizados en tests/money.test.ts.

[Diff completo 6fc44ef](evidencias/etapa-1-6fc44ef/DIFF_6FC.patch): dos documentos, **+154/-13**. Los cuatro parches se reconstruyeron contra los textos completos de sus extremos y producen exactamente los blobs nuevos; no quedan hunks omitidos. Los árboles completos confirman que entre ca9f239 y 6fc44ef solo cambian el informe y SALIDAS.md. Producto, pruebas, configuración, dependencias y licencia son idénticos entre la versión ejecutada por PC y la versión documental.

**M1M2-E2 cerrado:** money.ts:28 ofrece `10555`, `10,555.00`, `10.555,00` para miles y `10.55` para decimales. Todas esas alternativas producen los centavos esperados; la anterior instrucción «añade .00» desapareció. tests/money.test.ts:26 cubre el mensaje para coma y punto. Las pruebas existentes de alternativas válidas permanecen.

La corrección mantiene el rechazo de `10,555`/`10.555`, negativos y texto mezclado. El formulario sigue parseando antes de guardar; al fallar conserva el texto, presenta Alert y libera saving sin llamar a saveTransaction/onClose. Es una traza estática, no una prueba de UI.

**Regresión crítica histórica comprobada:** TransactionModal continúa usando formatMinorForInput para importes y formatRateMicros para tasas. rateToMicros tiene parser propio de hasta seis decimales. La prueba publicada «editar US$10 a tasa 60 conserva RD$600» permanece en tests/money.test.ts:62. En la comprobación propia acotada, editar/parsear US$10 a tasa 60 conserva **60 000 centavos DOP**, y la tasa 60.123456 conserva sus micros; no se reproduce el antiguo salto a 600 000 000.

**M1M2-E1 cerrado:** el informe nuevo y las salidas completas identifican SHA, entorno Windows/PowerShell/Node/npm, comandos y exits. La evidencia vigente es de **68/111** casos sobre ca9f239; sustituye la petición anterior de 66/109 sobre 4f78a39, cuyo aumento de dos casos concuerda con la regresión añadida. No se exige inventar logs históricos de 4f78a39.

## 3. Pruebas publicadas y evidencia propia

| Autor / comando | Resultado examinado | Alcance |
|---|---|---|
| PC: `npx jest --runInBand tests/money.test.ts tests/architecture.test.ts` | 2 suites, **68/68**, exit 0 | Funciones monetarias y control estructural del formulario |
| PC: `npm test` | 8 suites, **111/111**, exit 0 | Incluye repositorios, SQL de migraciones, libros y refrescos |
| PC: `npm run typecheck` | tsc sin diagnósticos publicados, exit 0 | TypeScript |
| PC: `npm run doctor` | **20/21, exit 1** | Único check fallido: versiones Expo/router |
| Nube: cuerpos de funciones puras en aislado JavaScript | **22 comprobaciones, 22 satisfactorias** | Aviso exacto, alternativas, rechazo, extremos editables, tasas y regresión USD |

[COMPROBACIONES.json](evidencias/etapa-1-6fc44ef/COMPROBACIONES.json) conserva fuente transformada, expectativas y resultados reales de Nube. Solo se retiraron elementos de tipos/export para evaluar las funciones pertinentes, sin cambiar sus cuerpos. **No es Jest, Node, Hermes, Expo ni ejecución de la app.** Las 111 pruebas, TypeScript y Doctor son salidas publicadas por PC, no comandos ejecutados por Nube. Actions y check-runs consultados para ambos SHAs: cero.

[MANIFIESTO.json](evidencias/etapa-1-6fc44ef/MANIFIESTO.json) conserva blobs, comprobación de todos los parches, alcance de árboles, bases de ramas y atribución de evidencia. No se repitieron compilaciones, exportaciones ni descargas de APK. Las exportaciones Metro del informe no traen una nueva ejecución vinculada a ca9f239 en SALIDAS.md: permanecen como antecedentes sin validar esta versión.

## 4. Hallazgos y condiciones abiertas

### DOC-ARTEFACTO — MEDIO — instrucciones contradictorias del candidato

**Comprobación:** informe línea 151 declara que el build `39dec9ea-2021-4b86-865a-6c2043d858d1`, fuente 4bbb616/839e2b3, no contiene M1/M2 y está reemplazado para aprobación final. La línea 185 vuelve a llamar «APK candidato definitivo» al mismo enlace y ordena descargarlo. El protocolo PF-01–PF-24, blob `ebebd5daad8ba32dc95057ab8ab63fb5696ff0c6`, líneas 5–11 todavía prescribe ese candidato antiguo.

Esto puede dirigir las pruebas físicas al artefacto equivocado. No acredita una falla del binario ni invalida el cierre E1/E2.

**PC:** marcar esas instrucciones como históricas y retirar la calificación de candidato definitivo vigente. Mantener el registro anterior intacto como antecedente y dejar la nueva ejecución física pendiente hasta que exista un candidato autorizado con build, commit fuente y SHA-256 identificados. No rellenar el protocolo con resultados ni atribuirle M1/M2 por cambiar un encabezado. Precisar también el carácter histórico/SHA de los resúmenes Metro; no se solicita compilarlos en esta revisión.

### CHECK-DOCTOR — MEDIO — puerta técnica todavía no satisfecha

**Comprobación:** SALIDAS.md:104–123 contiene 20/21, exit 1, con `expo` esperado `~57.0.30` frente a `57.0.29` y `expo-router` esperado `~57.0.28` frente a `57.0.27`. El informe refleja correctamente el fallo. La salida respalda que ese es el único check fallido; no prueba que los 20 restantes se ejecutaran en un teléfono.

El registro honesto cierra E1; **Doctor no queda verde ni se exime su puerta de aceptación**. No se ha demostrado una rotura de ejecución por esos parches.

**PC:** conservar el fallo y preparar su tratamiento por separado dentro de las autorizaciones de Marcos, con compatibilidad y salidas sobre el SHA resultante cuando proceda. No actualizar, excluir paquetes ni usar force bajo esta revisión.

## 5. Controles de Etapa 1 y v3.2

| Control | Contraste en 6fc44ef |
|---|---|
| Dinero | Enteros/BigInt, conversión mitad hacia arriba, tasa histórica independiente y formato editable exacto conservados; pruebas y regresión consultadas. |
| Persistencia / migraciones | database.ts comprueba cipher_version antes de migrar, valida clave antes de persistir una nueva y propaga errores; v1–v7, repositorios y pruebas no cambian. El SQL de tests usa node:sqlite; no acredita SQLCipher nativo. |
| Calendario | Validación de mes/día/año y bisiesto real en date.ts, aplicada en formulario y repositorio; casos de fechas imposibles presentes. |
| Libros | Consultas filtran ledger/mes, upsert impide cruzar libro/categoría y agregaciones filtran ledger. Se conservan pruebas de aislamiento, borrado y concurrencia. |
| Seguridad | SecurityProvider conserva loading/error bloqueantes ante rechazo de lectura SecureStore. No se identifica una corrección de M3 o B2/B3 en estos dos commits; conservan el alcance y comprobaciones pendientes del expediente anterior. No se afirman fallos físicos nuevos. |
| Pruebas | Hay logs PC completos para las comprobaciones indicadas; las regresiones de arquitectura son estáticas. No prueban navegación, errores nativos, cifrado real ni autenticación física. |
| Alcance | Solo mensaje/regresión y dos documentos; sin esquemas nuevos, módulos Claude, IA, dependencias o cambios de licencia. ImportRow, presupuestos DOP y reserva mensual existentes no se presentan como entrega de etapas futuras. |
| Tiendas | app.json/eas.json conservan configuración nativa/provisional. Siguen pendientes binario vigente, TestFlight, publicador/identificador y demás comprobaciones de tienda aplicables. Los avisos npm audit históricos no son una medición actualizada sobre ca9f239. |

Las 10 ramas claude/* se enumeraron con paginación (11 ramas en página 1, página 2 vacía). Se resolvió nuevamente el merge-base de cada cabecera contra 6fc44ef: **las diez parejas de SHAs coinciden con el seguimiento persistente**. Se conservan sus expedientes y límites, incluidas las revisiones incompletas/no aprobadas. No se crean duplicados ni se declara una revisión completa nueva de esas ramas.

fix-compat 9d0b544 conserva aprobación técnica contra a381748 e integración bloqueada; la política de montos requiere reconciliación con M1/M2 si Marcos autoriza integrar. La auditoría documental Claude 42b34bf corresponde al producto a381748; no audita por extensión ca9f239 ni cierra la etapa.

## 6. Instrucciones para PC y pruebas manuales

1. Conservar cerrados E1/E2 para estos SHAs; no reabrirlos por ausencia de logs que ya se publicaron.
2. Corregir DOC-ARTEFACTO en documentación, separando el APK histórico del futuro candidato vigente y sus registros de pruebas.
3. Mantener CHECK-DOCTOR, M3/B2/B3 y las demás puertas según su alcance; no incorporar producto, dependencias o Claude por esta revisión.
4. Cuando corresponda bajo autorización separada, vincular el candidato final con el código realmente revisado y completar el protocolo físico y la auditoría externa aplicable. No avanzar de etapa.

No hace falta una nueva decisión de Marcos para guardar este veredicto. Las decisiones previas de publicador/identificador y autenticaciones Apple siguen siendo suyas; esta revisión no las resuelve.

**En Android físico y en iPhone/TestFlight, con artefactos identificados de la versión final:** intentar `10.555` y `10,555`; verificar aviso legible, texto conservado y cero escrituras; corregir por separado a cada alternativa ofrecida y comprobar centavos/totales. Editar un centavo y US$10 a tasa 60 sin alterar dinero; probar tasa 60.123456, negativos/texto inválido, fechas imposibles, reembolsos y separación Personal/Negocio. Repetir persistencia, modo avión, bloqueo/cancelación, letra grande y modo oscuro. PC debe preparar PF-19–PF-24 para migraciones, SQLCipher, clave/estado SecureStore y permisos, con evidencia nativa por artefacto. **No realizadas por Nube; PF-01–PF-24 y la auditoría externa final permanecen pendientes.**

## 7. Publicación y buzón

Solo se publica documentación de revisión, preservando antecedentes. La respuesta al comentario 6252540820 se publica después de verificar este guardado y utiliza marcador por id/updated_at. Su seguimiento persistente se marca atendido únicamente después de verificar la respuesta real. No se inicia ni reanuda ninguna sesión de PC/Claude, ni se envían mensajes fuera del issue #2 autorizado.
