# Revisión independiente — Integración de módulos futuros

Fecha: 15 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad inmutable

- Rama: `claude/integration-v2`.
- Cabecera: `29ce288d612c5b87ea76f8b780be68a61c090d6a`.
- Base de comparación: **merge-base** `4b286d0d95dc94ea7be8a83f808d9b702dc30bac`, resuelto mediante GitHub frente a la implementación `f47abf794bdc43ba0afe04cba4a341ae1567c3a6` de la rama predeterminada `master`.
- Destino de compatibilidad examinado: `f47abf794bdc43ba0afe04cba4a341ae1567c3a6`. Los commits posteriores exclusivos de documentación del revisor no cambian esta base relevante.
- [Diff completo de la pareja de SHAs](https://github.com/marcosfeliz28/cuadre/compare/4b286d0d95dc94ea7be8a83f808d9b702dc30bac...29ce288d612c5b87ea76f8b780be68a61c090d6a). 81 archivos; +10549/−0 líneas. GitHub devolvió todos los patches y se contrastó su conteo de líneas; no se sustituyeron por el listado de nombres.
- Etapa/alcance: 2–5; no fusionar en bloque.

## Veredicto

**NO APROBADA / RECHAZAR su aceptación o integración con la evidencia actual.** Este dictamen no aprueba la etapa completa, no permite saltar sus puertas y no es válido para otra cabecera/base.

**El examen estático es parcial; NO se declara una revisión completa.** Se obtuvo el diff completo, pero obtenerlo no equivale a examinar cada archivo. Los archivos pendientes se enumeran abajo; cualquier salida truncada fue tratada como examen incompleto.

## Hallazgos y comprobaciones

### INT1 — ALTO — No se han resuelto las incompatibilidades de integración

Se conserva el hallazgo del parser que trata millón como tasa (P1) y el respaldo limitado al esquema 3 (B1), frente a la referencia actual con tope de tasa 1,000 y esquema 6. También se aplica I1: el contentHash del importador es de candidatos normalizados, no de bytes originales. Se contrastaron esos archivos, sin ejecutar esta rama.

La corrección del separador OCR sí está presente aquí: `1,200,50` se transforma antes de llamar al parser estricto. Eso no transfiere aprobación a la rama receipt individual ni a todos los módulos.

### INT2 — ALTO — Cierre conjunto sin puertas de etapa

El historial agrega módulos de Etapas 2–5. Una revisión de esta rama no autoriza fusionarlos en bloque ni avanzar desde la Etapa 1, cuyo cierre sigue pendiente. Los módulos deben revisarse e integrarse cuando corresponda, con el contrato vigente y sus evidencias.

## Evidencia de ejecución y solicitud concreta

El antecedente de PC conservado más abajo publica comandos y un resumen de 20 suites, 974 pruebas aprobadas y un todo para esta cabecera. Se registra como evidencia declarada de PC; no es una ejecución de nube ni de fix-compat. Faltan logs completos y entorno de esa ejecución para el expediente, además de una comprobación de compatibilidad con el destino actual. No hay Actions/checks asociados que permitan ampliarla automáticamente.

GitHub devuelve **0 workflow runs y 0 check runs para este SHA**; no hay pull requests publicados en el repositorio en la consulta realizada. No se ejecutaron nuevas pruebas, builds o exportaciones de esta rama en este seguimiento. Las comprobaciones anteriores de Etapa 1 se conservan vinculadas a sus SHAs, no se reutilizan como pruebas de estos módulos.

**No faltan los hashes ni la obtención del diff.** PC/autor debe publicar comandos y SALIDA REAL completa, con código de salida, SO, Node/npm y SHA exacto de código, de `npm test -- --runInBand` y `npm run typecheck`; añadir los checks relevantes a cualquier cambio de configuración/dependencias. Para documentación sin cambio de producto, identificar ese hecho y aportar los logs de ejecución que el propio informe dice haber realizado sobre el código auditado. No sustituirlos por «tests OK» ni por el conteo de casos escritos.

Puede guardar el expediente en `docs/informes/ramas/EVIDENCIA_29ce288d612c5b87ea76f8b780be68a61c090d6a.md` en master o enlazar logs de CI que apunten a ese SHA. Así se conserva la cabecera revisada. La solicitud queda aquí: no se pide a Marcos copiar archivos accesibles ni se envían mensajes al autor.

## Controles v3.2 y pendientes de inspección

Dinero/persistencia: incompatibilidades de parser y esquema y contrato de hashes comprobadas en fuente. Libros/seguridad: se aplican los límites y pendientes de los módulos individuales; no se ha completado el examen íntegro de 81 archivos. Migraciones: no modifica el runner SQL, pero snapshots siguen en v3. Alcance/tiendas: no autoriza fusión conjunta ni distribución.

Archivos cuyo contenido/diff se examinó íntegramente, incluyendo reutilización por blob idéntico:

- `docs/AUDITORIA_ETAPA_1.md`
- `src/domain/backup/backup.ts`
- `src/domain/backup/migrate.ts`
- `src/domain/budget.ts`
- `src/domain/importer/README.md`
- `src/domain/importer/amounts.ts`
- `src/domain/importer/analyze.ts`
- `src/domain/importer/duplicates.ts`
- `src/domain/importer/hashes.ts`
- `src/domain/importer/summary.ts`
- `src/domain/parser/README.md`
- `src/domain/parser/amounts.ts`
- `src/domain/parser/categories.ts`
- `src/domain/parser/index.ts`
- `src/domain/parser/types.ts`
- `src/domain/receipt/README.md`
- `src/domain/receipt/options.ts`
- `src/domain/receipt/sums.ts`
- `src/domain/recurring.ts`
- `tests/budget.test.ts`
- `tests/fixtures/synthetic/parser/README.md`
- `tests/recurring.test.ts`

**Pendientes de examen íntegro** (aunque algunos fragmentos críticos sí se leyeron):

- `.gitignore`
- `src/domain/backup/README.md`
- `src/domain/backup/errors.ts`
- `src/domain/backup/index.ts`
- `src/domain/backup/preview.ts`
- `src/domain/backup/restore.ts`
- `src/domain/backup/types.ts`
- `src/domain/backup/validate.ts`
- `src/domain/importer/columns.ts`
- `src/domain/importer/dates.ts`
- `src/domain/importer/index.ts`
- `src/domain/importer/rows.ts`
- `src/domain/importer/text.ts`
- `src/domain/importer/totals.ts`
- `src/domain/importer/types.ts`
- `src/domain/parser/dates.ts`
- `src/domain/parser/flow.ts`
- `src/domain/parser/normalize.ts`
- `src/domain/parser/numbers.ts`
- `src/domain/receipt/edit.ts`
- `src/domain/receipt/index.ts`
- `src/domain/receipt/labels.ts`
- `src/domain/receipt/numbers.ts`
- `src/domain/receipt/parse.ts`
- `src/domain/receipt/types.ts`
- `src/domain/receipt/verify.ts`
- `tests/backup.test.ts`
- `tests/fixtures/synthetic/importer/helpers.ts`
- `tests/fixtures/synthetic/importer/synthetic-bancario.csv`
- `tests/fixtures/synthetic/importer/synthetic-comercio-total.json`
- `tests/fixtures/synthetic/importer/synthetic-cuadre-solapado-A.json`
- `tests/fixtures/synthetic/importer/synthetic-cuadre-solapado-B.json`
- `tests/fixtures/synthetic/importer/synthetic-estado-cuenta-debito-credito.json`
- `tests/fixtures/synthetic/importer/synthetic-excel-serial.json`
- `tests/fixtures/synthetic/importer/synthetic-pedidosya-cuadre.json`
- `tests/fixtures/synthetic/importer/synthetic-subtotales.json`
- `tests/fixtures/synthetic/parser/cases.json`
- `tests/fixtures/synthetic/parser/categories.json`
- `tests/fixtures/synthetic/receipt/expected.json`
- `tests/fixtures/synthetic/receipt/synthetic-baucher-transferencia.txt`
- `tests/fixtures/synthetic/receipt/synthetic-delivery.txt`
- `tests/fixtures/synthetic/receipt/synthetic-restaurante.txt`
- `tests/fixtures/synthetic/receipt/synthetic-supermercado-ruido-ocr.txt`
- `tests/fixtures/synthetic/receipt/synthetic-supermercado.txt`
- `tests/fixtures/synthetic/receipt/synthetic-universidad.txt`
- `tests/fixtures/synthetic/receipt/synthetic-usd-cafe.txt`
- `tests/importer-amounts-dates.test.ts`
- `tests/importer-columns.test.ts`
- `tests/importer-fixtures.test.ts`
- `tests/importer-hashes-duplicates.test.ts`
- `tests/importer-rows.test.ts`
- `tests/importer-totals.test.ts`
- `tests/money-strict.test.ts`
- `tests/parser-fixtures.test.ts`
- `tests/parser.test.ts`
- `tests/receipt-fixtures.test.ts`
- `tests/receipt-options.test.ts`
- `tests/receipt-parse.test.ts`
- `tests/receipt-verify.test.ts`

## Instrucciones para PC y puertas de aceptación

Corregir los hallazgos aplicables, completar el examen pendiente y publicar las salidas solicitadas para la versión final. Mantener la Etapa 1 activa: la revisión técnica de `f47abf7` es APROBAR CON CAMBIOS; su cierre sigue pendiente de binario, pruebas físicas y auditoría externa aplicable. No fusionar esta rama ni modificar contratos compartidos por confianza en el autor; respetar el aviso previo para money/types. Las ramas no incorporan por esta revisión aprobación de librerías nativas, privacidad, tienda o publicación.

No se requiere una nueva decisión de Marcos para aportar logs o corregir incompatibilidades con reglas ya establecidas. Las pruebas físicas de iPhone/Android, cifrado/OCR/voz/criptografía nativa que correspondan y las auditorías externas de Etapas 1/3/6 siguen siendo puertas separadas en la etapa aplicable. No se declaran realizadas por inspeccionar código puro.

## Manifiesto verificable del diff obtenido

Este manifiesto permite volver a obtener cada blob; **no acredita por sí mismo lectura ni aprobación**. Para cada archivo añadido, el extremo base no existe; los archivos modificados conservan ambos extremos en el enlace de comparación.

| Archivo en cabecera | Blob SHA | Líneas |
|---|---|---|
| [.gitignore](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/.gitignore) | `d2972a68bf442e1c0e9e3838c5d05bbb207efa67` | +3/−0 |
| [docs/AUDITORIA_ETAPA_1.md](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/docs/AUDITORIA_ETAPA_1.md) | `c77fbf47e2d1a8de4c97ac71f2ccc1837147c1ee` | +63/−0 |
| [src/domain/backup/README.md](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/README.md) | `d55008652d2095d08dbfad728abd86fc31dd7097` | +131/−0 |
| [src/domain/backup/backup.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/backup.ts) | `dc1f7c26635f453a16ac79ac9e8e1f40fd6f028d` | +256/−0 |
| [src/domain/backup/errors.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/errors.ts) | `2836650ad1e4a65ce8894f8f01d00116b5d4ca72` | +63/−0 |
| [src/domain/backup/index.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/index.ts) | `6deafb2cfe8df777d3ff3d53d3914a44083a14d1` | +15/−0 |
| [src/domain/backup/migrate.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/migrate.ts) | `444337290513095c357c15bb02cfbeb05118e509` | +87/−0 |
| [src/domain/backup/preview.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/preview.ts) | `dee3bdc12b3479741ed700eb730ee50bb2f7d37f` | +83/−0 |
| [src/domain/backup/restore.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/restore.ts) | `a58fc64247f27102c09989ec54d523cb106f3729` | +480/−0 |
| [src/domain/backup/types.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/types.ts) | `fb3e3939e4f428dbac158b2c7f1a095975ffc13c` | +228/−0 |
| [src/domain/backup/validate.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/backup/validate.ts) | `8a18d41835c07797a6815aca1838f5f2f3776114` | +410/−0 |
| [src/domain/budget.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/budget.ts) | `99abeae6ae5749b0ea68c49bd3ece6fc811d5548` | +123/−0 |
| [src/domain/importer/README.md](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/README.md) | `8dae7393ce429bad3ba6b86545e5fccff9d6d6f6` | +53/−0 |
| [src/domain/importer/amounts.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/amounts.ts) | `bd7a8b4cec896fe82853d854270aa705f6fe5a63` | +124/−0 |
| [src/domain/importer/analyze.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/analyze.ts) | `9e0524ac8bd74000b7c79804295811cfe1f72636` | +50/−0 |
| [src/domain/importer/columns.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/columns.ts) | `5f2db6160c085fa5815cecc262be3d680362f823` | +198/−0 |
| [src/domain/importer/dates.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/dates.ts) | `ad62d5b1f9e676d8596fa337d4917e28dd713992` | +116/−0 |
| [src/domain/importer/duplicates.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/duplicates.ts) | `e3e07a3036787fc29203ddbec8e5368c83a8e115` | +58/−0 |
| [src/domain/importer/hashes.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/hashes.ts) | `ae2d8dadf4d0534a2f7f3e4be35b441b56313514` | +60/−0 |
| [src/domain/importer/index.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/index.ts) | `90bc55f944a79483e40b365e5432cb029d581172` | +11/−0 |
| [src/domain/importer/rows.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/rows.ts) | `ccb34cab0070824dd7758531b8b5f4ffc2dfcc9f` | +159/−0 |
| [src/domain/importer/summary.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/summary.ts) | `80dd416c99b6db6ccdb623083ee548263266d483` | +62/−0 |
| [src/domain/importer/text.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/text.ts) | `669c2cd25dd53d30f4c530d794638f7bf3ae1c7f` | +25/−0 |
| [src/domain/importer/totals.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/totals.ts) | `1b05b7d4d9bc8cf798e133fa357ffcc8e04e5aa3` | +112/−0 |
| [src/domain/importer/types.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/importer/types.ts) | `7e10bd3745964cdae6fa6ffed266d1f33b6a6636` | +179/−0 |
| [src/domain/parser/README.md](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/README.md) | `ffec243b198dbbc2f3d44ec7ecb19ee6780759dc` | +47/−0 |
| [src/domain/parser/amounts.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/amounts.ts) | `8a8600997591f471df70bcc65aa0452156ab17a3` | +227/−0 |
| [src/domain/parser/categories.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/categories.ts) | `cfd055d3b825c4acefcd323dde7b8ed3af1d338f` | +95/−0 |
| [src/domain/parser/dates.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/dates.ts) | `3a3957aabb7d8874aa6140ff9032e607a85c3cb7` | +195/−0 |
| [src/domain/parser/flow.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/flow.ts) | `a860b447f68bb56f2b1fb5d96ab10a4f5faf6f6d` | +154/−0 |
| [src/domain/parser/index.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/index.ts) | `4c3d95454f0faafc739be6c4f3a3de29b9673e98` | +185/−0 |
| [src/domain/parser/normalize.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/normalize.ts) | `8c48c084696ab702e7b9ef5780f87c7c3b2acead` | +99/−0 |
| [src/domain/parser/numbers.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/numbers.ts) | `7a8b645637a5cea8d84c453b993fe5a3bb7b58e2` | +100/−0 |
| [src/domain/parser/types.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/parser/types.ts) | `1f89277148de8dcf85220b34c0b5ca1260bb2e4d` | +64/−0 |
| [src/domain/receipt/README.md](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/README.md) | `d791139615945c180837d507dd7e43c725f3d55d` | +45/−0 |
| [src/domain/receipt/edit.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/edit.ts) | `9441f8adbeccf4c62c995b6510f56cfbd0e3d0c4` | +72/−0 |
| [src/domain/receipt/index.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/index.ts) | `236b77cc4bd73c0706c19247e660491b17a19657` | +32/−0 |
| [src/domain/receipt/labels.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/labels.ts) | `ab7651cd5da8ed7a9641c8b39128b8c0d21dfe68` | +66/−0 |
| [src/domain/receipt/numbers.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/numbers.ts) | `de8f96fa58ae59ebfea15250b297f12d1c357566` | +181/−0 |
| [src/domain/receipt/options.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/options.ts) | `d616033ce9486cd2bb613a2a81afae32a0a36b8b` | +165/−0 |
| [src/domain/receipt/parse.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/parse.ts) | `6989aceaa66910c5447810a2e7f2577f96cdf4b0` | +189/−0 |
| [src/domain/receipt/sums.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/sums.ts) | `2fd5963d9746dfb7ad7e544eaeb7acf7968c5070` | +50/−0 |
| [src/domain/receipt/types.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/types.ts) | `ace4ed09e047d50046b8a568ed2125f9aefff1b4` | +69/−0 |
| [src/domain/receipt/verify.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/receipt/verify.ts) | `bfd8c5ddbbf88d953e80d3001bf0a135dd2d57af` | +261/−0 |
| [src/domain/recurring.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/src/domain/recurring.ts) | `1a53396103fd62f02f66f7e37b544d9c5d58dcf1` | +166/−0 |
| [tests/backup.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/backup.test.ts) | `5d6eb398c2dd1f7ae17ab05e9d8a422a7ea9ffe4` | +1191/−0 |
| [tests/budget.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/budget.test.ts) | `3676a9d65623482359883acb645c0d99e14fa569` | +199/−0 |
| [tests/fixtures/synthetic/importer/helpers.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/helpers.ts) | `804a053b6c2c42c1d1a57e15971797063c7e219c` | +47/−0 |
| [tests/fixtures/synthetic/importer/synthetic-bancario.csv](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-bancario.csv) | `81dbaecae37fb107a35d4de3e5c5b661b8f7f283` | +7/−0 |
| [tests/fixtures/synthetic/importer/synthetic-comercio-total.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-comercio-total.json) | `4a818220cfe88ccc69fe445bebe137861bc2e66d` | +10/−0 |
| [tests/fixtures/synthetic/importer/synthetic-cuadre-solapado-A.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-cuadre-solapado-A.json) | `4115f0f0bb982c10bc55e7e95ea29a2440289d27` | +12/−0 |
| [tests/fixtures/synthetic/importer/synthetic-cuadre-solapado-B.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-cuadre-solapado-B.json) | `7ab8a5f368b9b8f1eb14ff75d807f5ef91abf864` | +13/−0 |
| [tests/fixtures/synthetic/importer/synthetic-estado-cuenta-debito-credito.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-estado-cuenta-debito-credito.json) | `2515d97e797cc802776ba46fdcf7c9a7b496d300` | +14/−0 |
| [tests/fixtures/synthetic/importer/synthetic-excel-serial.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-excel-serial.json) | `0650dc157f4e465f562a75d6c14bc0512ec64588` | +11/−0 |
| [tests/fixtures/synthetic/importer/synthetic-pedidosya-cuadre.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-pedidosya-cuadre.json) | `0f6460c07191a7426e75049feff4dd4b8d1f94ad` | +16/−0 |
| [tests/fixtures/synthetic/importer/synthetic-subtotales.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/importer/synthetic-subtotales.json) | `c39aeed6f532e88fd6901b093fd3a90f67814fed` | +16/−0 |
| [tests/fixtures/synthetic/parser/README.md](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/parser/README.md) | `264e5a6525ffb6a078cadec7c8171152b27dff8f` | +26/−0 |
| [tests/fixtures/synthetic/parser/cases.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/parser/cases.json) | `061d396eaa01e38f75cc535cf5dc80a405b5d3c5` | +120/−0 |
| [tests/fixtures/synthetic/parser/categories.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/parser/categories.json) | `74cdb311ae24532abdd6174afaa98ad458db7f4f` | +15/−0 |
| [tests/fixtures/synthetic/receipt/expected.json](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/expected.json) | `1bdc9d39ba8c33062fc673b2b3b8fd304942cbc7` | +10/−0 |
| [tests/fixtures/synthetic/receipt/synthetic-baucher-transferencia.txt](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/synthetic-baucher-transferencia.txt) | `9198a5c9aad86e954ba889f4c8c2b05d9aa1fd4f` | +9/−0 |
| [tests/fixtures/synthetic/receipt/synthetic-delivery.txt](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/synthetic-delivery.txt) | `cfb3c545899597aea7336cb9053c707c10584f20` | +9/−0 |
| [tests/fixtures/synthetic/receipt/synthetic-restaurante.txt](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/synthetic-restaurante.txt) | `4ad855b9d7841a7f1a4a0431ad464c3bb96d4599` | +10/−0 |
| [tests/fixtures/synthetic/receipt/synthetic-supermercado-ruido-ocr.txt](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/synthetic-supermercado-ruido-ocr.txt) | `84ed421527ee3168d5580292b1c314890a3d4ee9` | +7/−0 |
| [tests/fixtures/synthetic/receipt/synthetic-supermercado.txt](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/synthetic-supermercado.txt) | `b0f7724e116471919e78c39a3008a6783f5a4689` | +16/−0 |
| [tests/fixtures/synthetic/receipt/synthetic-universidad.txt](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/synthetic-universidad.txt) | `dd4c87fe1a5bbd077d15557437922e2104ab05e2` | +8/−0 |
| [tests/fixtures/synthetic/receipt/synthetic-usd-cafe.txt](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/fixtures/synthetic/receipt/synthetic-usd-cafe.txt) | `97a37af387d7a7d586812244b94a7ef465ccc9d7` | +9/−0 |
| [tests/importer-amounts-dates.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/importer-amounts-dates.test.ts) | `bfe7f02d38ef20f9f7b97c40b82e316b383a7f9f` | +189/−0 |
| [tests/importer-columns.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/importer-columns.test.ts) | `9b4543e5780889e24e35554a66d69a89619fefc4` | +148/−0 |
| [tests/importer-fixtures.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/importer-fixtures.test.ts) | `5759c753e7eef4a37de763556deabcefc331bc1a` | +215/−0 |
| [tests/importer-hashes-duplicates.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/importer-hashes-duplicates.test.ts) | `289ad5b6c3f3d04a3ec18776ee534fe86d982e03` | +247/−0 |
| [tests/importer-rows.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/importer-rows.test.ts) | `2421c74e1b4372abd33ee1883de6eed4a9b67f02` | +295/−0 |
| [tests/importer-totals.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/importer-totals.test.ts) | `f3abd404bb9cc657d7ffef097d3ab86c9b3c3336` | +149/−0 |
| [tests/money-strict.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/money-strict.test.ts) | `7182f8a4c72cad378bda13ae6b536aa1055995ad` | +54/−0 |
| [tests/parser-fixtures.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/parser-fixtures.test.ts) | `ad1379c571355d6e7115f4ba5a40e5f9103893b9` | +67/−0 |
| [tests/parser.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/parser.test.ts) | `54ed9b79de17555310b644c38108f32b90a9d228` | +672/−0 |
| [tests/receipt-fixtures.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/receipt-fixtures.test.ts) | `328cb9db194327b0dbc905da00c23d0a6d189125` | +126/−0 |
| [tests/receipt-options.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/receipt-options.test.ts) | `94e0cb726613c67131d04d514714945ce667f83b` | +238/−0 |
| [tests/receipt-parse.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/receipt-parse.test.ts) | `d4ea0ebd7d6f7d6ab1455db094d2692f8325239b` | +267/−0 |
| [tests/receipt-verify.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/receipt-verify.test.ts) | `6c6411d0f5abf33617881632a0c105f3a6cbde0b` | +211/−0 |
| [tests/recurring.test.ts](https://github.com/marcosfeliz28/cuadre/blob/29ce288d612c5b87ea76f8b780be68a61c090d6a/tests/recurring.test.ts) | `90105352582aaa0e530dfa52e06e0f1cabd93ba4` | +285/−0 |

---

## Antecedente de PC conservado literalmente

El siguiente texto corresponde a la revisión preliminar anterior. Sus expresiones de pruebas aprobadas son afirmaciones de PC; no reemplazan el veredicto independiente ni la evidencia pendiente descrita arriba.

# Revisión preliminar — `claude/integration-v2`

## Identidad exacta

- Rama: `origin/claude/integration-v2`
- Cabecera revisada: `29ce288d612c5b87ea76f8b780be68a61c090d6a`
- Base común con `master` al revisar: `4b286d0d95dc94ea7be8a83f808d9b702dc30bac`
- Worktree aislado: `.claude/review-integration-v2`

## Alcance observado

La rama integra en un solo historial los cinco módulos futuros: parser, recurrentes/presupuestos, importador, recibos y respaldo. Además añade una auditoría de Etapa 1, una prueba monetaria y un ajuste dentro del módulo de recibos. No modifica `src/domain/types.ts` ni `src/domain/money.ts`.

Por contener Etapas 2–5 juntas, **no debe fusionarse en bloque** sobre `master`. La integración correcta sigue siendo revisar e integrar cada rama `claude/*` al llegar a su etapa.

## Evidencia ejecutada sobre la cabecera exacta

```text
npm test -- --runInBand
Test Suites: 20 passed, 20 total
Tests:       1 todo, 974 passed, 975 total

npm run typecheck
tsc --noEmit
exit 0

npm run doctor
21/21 checks passed. No issues detected!
```

## Hallazgo de integración bloqueante para Etapa 2

`src/domain/parser/amounts.ts` usa `convertToBaseMinor(mantissa, factor * RATE_SCALE)` para multiplicadores `mil` y `millón`. Desde `master` `1eff60f`, `convertToBaseMinor` rechaza tasas mayores de 1,000 DOP/USD. Por tanto, al integrar sin adaptación, expresiones de millones fallarían aunque las pruebas de la rama pasen sobre su base antigua.

Resolución prevista al integrar `claude/parser`: conservar intacta la lógica propuesta por Claude en su rama y adaptar la llamada en la integración para usar multiplicación entera segura que no confunda un factor numérico con una tasa de cambio. Luego ejecutar de nuevo todo el conjunto de pruebas contra el `master` actualizado.

## Observaciones adicionales

- `src/domain/recurring.ts` documenta que el índice único ignora borrados, pero `master` ya usa esquema v4 y reserva el mes incluso tras borrado lógico. El comentario y las consultas de integración deberán alinearse con v4.
- El único `test.todo` de la rama pide rechazar tasas superiores a 1,000; ese caso ya está resuelto y probado en `master` `1eff60f`.
- La auditoría de Etapa 1 de Claude fue revisada por separado en `docs/revisiones/REVISION_CLAUDE_ETAPA_1.md`.

## Dictamen preliminar

- Pruebas propias de la rama: pasan.
- Fusión de `claude/integration-v2`: rechazada por mezclar etapas y por incompatibilidad con el contrato monetario actualizado.
- Ramas individuales: pendientes de revisión completa y de la revisión independiente de ChatGPT Nube en la etapa correspondiente.
