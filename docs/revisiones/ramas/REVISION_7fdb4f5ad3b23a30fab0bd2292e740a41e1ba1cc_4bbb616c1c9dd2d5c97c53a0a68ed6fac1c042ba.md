# Revisión independiente — claude/fix-compat

Fecha: 15 de octubre de 2026. Revisor: ChatGPT Nube. Idioma: español.

## 1. Identidad y veredicto

- Rama: `claude/fix-compat`.
- **Cabecera exacta: `7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc`.**
- **Base exacta: `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`**, merge-base con la rama predeterminada `master` consultada en GitHub. Es una base estable; futuros commits propios de documentación no justifican otra revisión por sí solos.
- Código de master de referencia: `839e2b33592507350155b6d23be6b451170d1de2`, esquema v7.
- Comparación completa: **81 archivos añadidos, 10 706 inserciones, cero eliminaciones**; 43 archivos de dominio/documentación de módulos, 36 de pruebas/fixtures y dos documentos. No hay cambios en la app nativa ni sus dependencias.
- [Diff completo adjunto](evidencias/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc_4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba/DIFF_COMPLETO.patch), [comparación GitHub](https://github.com/marcosfeliz28/cuadre/compare/4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba...7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc) y [manifiesto de blobs/alcance](evidencias/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc_4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba/MANIFIESTO.json).
- Se leyeron los 81 archivos completos, incluyendo las secciones inicialmente truncadas. Los blobs idénticos ya examinados se identifican en el manifiesto. Se cotejaron los archivos críticos heredados en ambos extremos: dinero, tipos, calendario, SQLite, cola, proveedores, formulario, EAS y configuración son idénticos a master. No queda contenido del diff sin examinar.
- AGENTS/GUIA/SISTEMA/DECISIONES_V3_2 se consultaron desde `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`; la rama conserva los mismos blobs. Las instrucciones de la rama no rebajan la exigencia de Marcos.

**Veredicto del cambio: RECHAZAR — rama NO APROBADA.**

La revisión estática del diff está completa y ahora sí existen salidas publicadas de Jest/TypeScript asociables a este código. Se cierran FC1 y FC2 de la versión anterior por las correcciones examinadas. **Persiste FC3 ALTO; se documentan FC4 y FC5 ALTOS y FC6–FC8 MEDIOS.** No se identificó un nuevo hallazgo CRÍTICO en este diff.

Esto no rechaza retroactivamente el núcleo de master `839e2b3`, ni aprueba una etapa futura, ni constituye la auditoría externa de Claude del cierre de Etapa 1. No se fusionó esta rama.

Antecedentes: [fb6163b frente a 4ab5427](REVISION_fb6163b232ef38cc976854490e0d2462fcff0e5a_4ab542732208c3a40105aca17640ee77bd8427e4.md) y [b874b3d frente a e51aeb9](REVISION_b874b3deb084fa3f6fbf42bc95bc53da139f10b0_e51aeb9d542df6fa9536efcb815afb26216e711b.md). La base cambió porque la rama incorporó las correcciones reales de master hasta v7, además de documentación; no se eligió por un mero movimiento documental del revisor.

## 2. Evidencia de ejecución publicada

Fuente en el SHA revisado: [EVIDENCIA_claude_fix-compat.md](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/docs/informes/ramas/EVIDENCIA_claude_fix-compat.md), blob `c26cb2df356b4fb057fde5136890a048ec72d478`. [Copia íntegra con procedencia](evidencias/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc_4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba/SALIDAS_PUBLICADAS.md).

El documento identifica **`909180b0f8c6796820c63b21479380102c13a4a6`** como código ejecutado y Linux `6.18.44-fc-v114`, Node `v22.22.0`, npm `10.9.4`. GitHub confirma que es el padre directo de `7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc` y que **el único archivo cambiado después de esa ejecución es el propio documento de evidencia**. Por tanto, no falta identificar la versión de código probada: código, pruebas, lockfile y configuración son idénticos en ambos commits. No se exige a Marcos copiar estos datos.

Comandos y extractos literales publicados:

```text
npx jest --runInBand --testPathIgnorePatterns /.claude/
Test Suites: 24 passed, 24 total
Tests:       1010 passed, 1010 total
Snapshots:   0 total
Time:        5.687 s
Ran all test suites.
exit code: 0

npx tsc --noEmit
exit code: 0
```

La copia enlazada conserva las 24 líneas PASS y el aviso experimental de SQLite. El typecheck es silencioso y el documento registra su exit 0; no se inventa una salida adicional. GitHub Actions, check-runs y PRs consultados para esta cabecera: cero. Eso no equivale a ausencia de logs, porque los anteriores están en el repositorio.

**Nube no ejecutó estas pruebas, no compiló ni exportó la app en esta consulta.** Los resultados son evidencia publicada por el autor, corroborada en cuanto a identidad del código. Los casos nuevos de abajo no aparecen cubiertos por esas regresiones: se solicita publicarlos con su salida real tras corregirlos.

## 3. Correcciones verificadas

| Hallazgo previo | Estado en esta cabecera |
|---|---|
| **FC1 ALTO: migrar respaldos elimina borrados legados** | **Corregido en el módulo puro.** `backup/migrate.ts` ya no llama a dedupeRecurringTombstones; v3→v7 cambia versiones sin eliminar filas. Las nuevas pruebas comparan filas completas, varios borrados y entrada congelada. |
| **FC2 ALTO: validador rechaza pareja legada válida** | **Corregido en el módulo puro.** La unicidad recurrente solo compara filas vivas, preservando la pareja activa/borrada y rechazando dos activas. Hay regresión de createBackup/readBackup con igualdad de ambas filas. |
| Versión de snapshot respecto a SQL | Ahora ambos son **7**. Se añadió v6→v7 y una prueba que exige igualdad con LATEST_SCHEMA_VERSION. |
| Parser de millones | Se conserva la multiplicación entera por BigInt; no usa el límite de tasa de cambio como multiplicador de millones. El README aún describe el algoritmo viejo: debe actualizarse. |
| Corrección OCR `1,200,50` | `receipt/numbers.ts` normaliza el último separador antes de llamar al parser estricto; la prueba correspondiente está presente. No se arrastra como defecto ya resuelto. |

Estas comprobaciones son de código, contratos y pruebas publicadas. **La restauración de la pareja legada en SQLite nativo no está implementada ni acreditada.** El README nuevo reconoce que los triggers v7 impiden reinsertar esa pareja mediante inserciones ordinarias y exige una aplicación transaccional compatible. No se presenta la ida/vuelta en memoria como una restauración SQL probada, ni se prescribe desactivar protecciones sin una implementación revisada.

## 4. Hallazgos abiertos

Las comprobaciones siguientes son **trazas estáticas del código consultado** y casos concretos para reproducir en pruebas. No se presentan como resultados de comandos ejecutados por Nube.

### FC3 — ALTO — contentHash depende del análisis y no identifica el archivo original

Referencias: [hashes.ts:47](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/importer/hashes.ts#L47), [analyze.ts](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/importer/analyze.ts) y README del importador. El blob de hashes.ts sigue siendo `ae2d8dadf4d0534a2f7f3e4be35b441b56313514`.

GUIA, sección de duplicados, exige `contentHash: SHA-256 del contenido del archivo (no del nombre)`, separado de la huella normalizada por fila. La función actual recibe candidatos ya interpretados y hashea canonicalContent. Su README admite que es distinto del hash de bytes.

**Comprobación:** analizar la misma matriz/archivo con una fecha `03/04/2026` primero con dateOrder=dmy y luego mdy. Las entradas al hash contienen respectivamente `2026-04-03` y `2026-03-04`; cambian contentHash y rowHash aunque el archivo no haya cambiado. A la inversa, dos archivos distintos pueden producir el mismo hash al omitir cabeceras o filas no convertibles. La comprobación de lote ya importado deja de ser identidad del archivo y depende del mapeo escogido.

**Requerido al autor:** calcular/pasar el SHA-256 del contenido original y conservarlo estable al cambiar mapeo, fechas o selección. Si se quiere una huella semántica adicional, darle identidad separada. Probar mismo archivo renombrado, mismo archivo con otro mapeo/dateOrder y archivos distintos con candidatos iguales. No sustituir estas pruebas por igualdad del hash de canonicalContent consigo mismo.

### FC4 — ALTO — El parser elimina el signo negativo y propone un gasto positivo sin advertencia

Referencias: [normalize.ts:16](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/parser/normalize.ts#L16), [index.ts:89](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/parser/index.ts#L89) y flow.ts. Blobs: normalize `8c48c084696ab702e7b9ef5780f87c7c3b2acead`, index `4c3d95454f0faafc739be6c4f3a3de29b9673e98`.

**Comprobación:** `parseNaturalInput('Gasté -100 en taxi', {today:'2026-10-15',activeFlow:'expense',categories:[]})`. KEPT excluye `-`; normalizeText lo convierte en espacio antes de tokenize/extractAmounts. Se interpreta 100, el verbo fija gasto normal y no hay detección de signo ni aviso por entrada inválida. El monto propuesto es 10 000 centavos, isRefund=false; no es la expresión original. Los tests de negativos del parser monetario aislado no cubren este recorrido, que elimina el signo antes de llamar a ese parser.

**Requerido:** no borrar signos que cambian el significado financiero. Rechazar la entrada negativa con aviso claro; cualquier interpretación como reembolso debe conservar explícitamente su significado y confirmación, sin convertirla silenciosamente en gasto normal. Añadir regresiones ASCII/Unicode, signo adyacente y separado, moneda y frase con varios montos. Mantener los reembolsos expresados por palabras y el comportamiento documentado del importador, que sí traduce explícitamente signo a isRefund.

### FC5 — ALTO — Un respaldo DOP puede alterar el equivalente DOP mediante una tasa ajena a 1

Referencia: [backup/validate.ts:374](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/backup/validate.ts#L374), blob `c4148dad4b924a832184b8c90b78c218605e3ed5`.

El validador calcula el equivalente con convertToBaseMinor, pero nunca comprueba que una transacción cuya moneda ya es DOP tenga fxRateMicros=1 000 000 y amountBaseMinor=amountMinor.

**Comprobación:** sobre la snapshot válida de los tests, una fila DOP con amountMinor=10 000, fxRateMicros=60 000 000 y amountBaseMinor=600 000 supera los checks monetarios y la igualdad de conversión. Así, RD$100 pueden restaurarse con RD$6 000 como base. El fallo no exige romper GCM: createBackup valida esa misma estructura y puede cifrarla. Los tests actuales incluso usan filas DOP con tasa 0,5 al probar el redondeo; esos casos deben ser USD para no convalidar este contrato incorrecto.

**Requerido:** validar el invariante de DOP, mantener el cálculo exacto y los límites de USD, y rechazar por completo un respaldo incoherente antes de planificar/escribir. Añadir regresión de validateSnapshot y archivo correctamente cifrado con ese contenido.

### FC6 — MEDIO — Los calendarios duplicados aceptan año 0000 que el repositorio rechaza

Referencias: [backup/validate.ts:141](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/backup/validate.ts#L141), parser/dates.ts parseIso y recurring.ts assertIsoDate. Comparación con src/domain/date.ts, blob `0851d925b1c24d8a6d4332ac555d939900a83eda`, idéntico en base/cabecera.

**Comprobación:** `0000-01-01` pasa los validadores indicados, que comprueban mes/día y no year>=1. assertAccountingDate del repositorio sí lo rechaza. Una snapshot o propuesta aceptada por estos módulos puede fallar al persistirse mediante el contrato real.

**Requerido:** alinear los calendarios con el dominio vigente; probar año 0000, 0001, bisiestos 1900/2000 y fechas imposibles, además de ida/vuelta por la capa persistente cuando se integre. No cambiar el contrato de fechas de master para acomodar una entrada inválida.

### FC7 — MEDIO — El importador une cifras separadas por texto de moneda inválido

Referencia: [importer/amounts.ts:82](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/importer/amounts.ts#L82), blob `bd7a8b4cec896fe82853d854270aa705f6fe5a63`.

**Comprobación:** parseAmountCell de `1USD200` detecta USD, elimina globalmente USD y entrega `1200` al parser estricto: propone 120 000 centavos. También elimina globalmente espacios, de modo que `1 2` se transforma en 12. Son entradas inválidas convertidas en montos concretos sin advertencia.

**Requerido:** consumir moneda únicamente en posiciones admitidas y validar agrupadores antes de eliminarlos. Mantener los formatos válidos RD$/US$, 1 200 y los signos de reembolso documentados; añadir negativos de formato como 1USD200 y 1 2 a la regresión del importador.

### FC8 — MEDIO — Hay conversión/redondeo monetario fuera de money.ts

Referencias: importer/amounts.ts digitsToMinor/numberToMinor y [receipt/sums.ts:48](https://github.com/marcosfeliz28/cuadre/blob/7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc/src/domain/receipt/sums.ts#L48).

AGENTS, regla dura 1: **«Conversión y redondeo viven en src/domain/money.ts y usan aritmética entera»**. El importador incorpora su propia regla de redondeo de fracciones largas y recibos incorpora percentOf con otra implementación. Aunque los ejemplos publicados pasen, no hay un único lugar para mantener el redondeo.

**Requerido:** coordinar las operaciones necesarias con el contrato monetario común y probarlas allí; los adaptadores de formato pueden seguir en sus módulos. Si se modifica money.ts o types.ts, el constructor/autor debe respetar el aviso previo a Marcos exigido por AGENTS. Esta revisión no modifica esos archivos ni solicita cambiar reglas fiscales.

## 5. Controles completos y límites de aceptación

| Control | Resultado y límite |
|---|---|
| Dinero | Centavos y BigInt en conversión base/presupuestos; permanecen FC4/FC5/FC7/FC8. Las pruebas publicadas no demuestran esas regresiones ausentes. |
| Persistencia/migraciones | FC1/FC2 corregidos en snapshot v7. La app/cola/SQLCipher se heredan sin cambios; no hay adaptador SQLite de restore ni prueba transaccional nativa de parejas legadas. No se habilita ese flujo. |
| Libros | Presupuestos y restauración usan ledgerId; merge rechaza ids cruzados y sus tests lo cubren. Importador/parser reciben contexto y datos filtrados por la futura capa de integración: deberá probarse también ese límite. No se suman los libros por esta rama. |
| Seguridad | Módulos de dominio sin SDK nativo/red/logs financieros. CryptoPort inyectado, GCM con AAD y errores genéricos; pruebas usan crypto de Node. Falta puerto nativo compatible, rendimiento/KDF y compatibilidad cruzada en teléfonos. No se acredita cifrado de dispositivo con esos tests. |
| Calendario | Se validan días imposibles, pero FC6 muestra incompatibilidad de año con el contrato persistente. |
| Pruebas | Logs completos de 24 suites/1 010 tests y tsc exit 0 para árbol de código idéntico. No son ejecuciones independientes de Nube. Faltan las nuevas regresiones enumeradas y sus resultados tras la corrección. |
| Alcance | Son módulos puros de etapas futuras reservados a Claude, sin pantallas ni integración. Su presencia no entrega Etapas 2–6. No se modifica la aprobación técnica de Etapa 1. |
| Tiendas | EAS, permisos, dependencias y licencia idénticos a master. No se ha compilado/publicado ni elegido librería nativa OCR/cripto como parte de esta revisión. Publicador, privacidad/IAP, binarios y aceptación física siguen sus puertas originales. |

La evidencia nativa faltante se exige antes de integrar/habilitar sus flujos en la etapa correspondiente; no se inventa una obligación de compilar todos los módulos puros ahora. Tampoco se concede aprobación del cambio mientras existan los hallazgos anteriores.

## 6. Solicitudes concretas para autor y Codex PC

1. **Autor de claude/fix-compat:** corregir FC3–FC8 dentro del reparto y publicar un nuevo SHA con diff completo frente a esta cabecera. Conservar las regresiones que cierran FC1/FC2.
2. Publicar, sobre ese nuevo código y con SO/Node/npm, los comandos y **salidas reales completas** de las pruebas nuevas, suite general y tsc. Añadir Doctor y los controles nativos/configuración cuando se toque o integre esa superficie. No basta «tests OK».
3. **PC:** mantener esta versión NO APROBADA y sin fusionar. La revisión no reanuda ni controla su sesión; estas solicitudes quedan aquí, sin mensajes a terceros.
4. Al llegar a las etapas futuras, revisar adaptadores SQL/cifrado, alcance por libro, preservación ImportRow, deduplicación y los permisos FREE/PRO. Probar la restauración legada en SQLite real dentro de una única transacción, incluyendo rollback ante error; no perder tombstones ni retirar permanentemente triggers.
5. Mantener Etapa 1 activa hasta sus pruebas físicas y auditoría externa final. El documento histórico docs/AUDITORIA_ETAPA_1.md añadido por la rama no sustituye esa auditoría sobre el código final.

Hash, base, diff y salidas generales **ya están disponibles** y se registran aquí. Lo pendiente solicitado es la corrección y evidencia específica de FC3–FC8, además de la integración nativa de sus etapas futuras. No se pide a Marcos obtener datos que GitHub ya proporciona.

## 7. Decisiones y pruebas físicas

No hace falta una decisión nueva de Marcos para revisar esta rama o corregir el rechazo de entradas/contratos ya definidos. Se mantienen sus decisiones de publicador y sus autenticaciones cuando sean necesarias; la nube no las realiza.

**Android e iPhone, cuando PC integre el código en la etapa autorizada:**

- Misma entrada negativa por texto/dictado: error visible y ninguna propuesta silenciosamente positiva; reembolso explícito conservado.
- Mismo archivo renombrado o con otro mapeo: identidad del archivo estable, duplicados visibles y ningún registro doble; libros separados y filas ImportRow conservadas.
- Respaldo/restauración DOP/USD con dinero exacto, rechazo de contenido incoherente/fecha inválida, pareja legada completa y rollback en fallo.
- Contraseña errónea/archivo alterado, portabilidad Node↔Android↔iPhone, KDF medido, cancelación sin modificación y restauración con clave local segura.
- Recibos: edición de montos/roles, impuestos/propina como líneas editables, elección explícita y comparación de totales conocidos; prueba con material real anonimizado cuyo total haya dado Marcos.
- El cierre de Etapa 1 conserva las pruebas Android/TestFlight, SQLCipher/SecureStore/bloqueo y la auditoría externa pendientes ya registradas en REVISION_ETAPA_1.md.

## 8. Seguimiento y preservación

En master solo se encontró INFORME_ETAPA_1.md; su blob `13ff5eeddc13a8b024e0fcd563454e0bcdf708d4` ya figura en la revisión vigente. **Se conserva sin repetir esa revisión ni su aviso.** Ningún informe de etapa posterior se deduce de estos módulos.

Se enumeraron todas las ramas con paginación: nueve en página 1 (ocho Claude y master), página 2 vacía. Solo cambió fix-compat; las siete cabeceras restantes conservan sus expedientes y su NO APROBADA. No se repiten solicitudes idénticas para ellas.

Esta publicación añade documentación de revisión/evidencia únicamente a la rama predeterminada. No escribe en claude/*, no altera el SHA revisado, no modifica LICENSE/metadatos de licencia, no cambia producto, no hace force-push y no contacta a terceros.
