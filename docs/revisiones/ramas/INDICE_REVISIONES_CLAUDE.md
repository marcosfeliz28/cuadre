# Seguimiento independiente de ramas Claude

Consulta de GitHub: 15 de octubre de 2026. Rama predeterminada `master`, consultada en `24626a98c0c2f73f07da87e7d7835d47a5801588`. Código de referencia: `839e2b33592507350155b6d23be6b451170d1de2` (SQL v7).

Enumeración con per_page=100: página 1, nueve ramas (ocho claude/* y master); página 2, vacía. Las ocho ramas conservan **NO APROBADA**. Los expedientes anteriores parciales mantienen su contenido pendiente; no se convierten en completos por este registro.

| Rama | Cabecera | Merge-base | Revisión |
|---|---|---|---|
| `claude/audit-seguimiento` | `f279ce76ec3215fd81b98267b81831fb839a03dd` | `07e63a91d32b51d04c38b01f1cc0ea94b7046e86` | [NO APROBADA](REVISION_f279ce76ec3215fd81b98267b81831fb839a03dd_07e63a91d32b51d04c38b01f1cc0ea94b7046e86.md) |
| `claude/backup` | `74f9c0089856ce293d759812ddf1186c118a4731` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_74f9c0089856ce293d759812ddf1186c118a4731_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/importer` | `049d8b378d89efa8f180b61c8eccf004971a1794` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_049d8b378d89efa8f180b61c8eccf004971a1794_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/integration-v2` | `29ce288d612c5b87ea76f8b780be68a61c090d6a` | `4b286d0d95dc94ea7be8a83f808d9b702dc30bac` | [NO APROBADA](REVISION_PRELIMINAR_CLAUDE_INTEGRATION_V2.md) |
| `claude/parser` | `6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/receipt` | `58fe670f2353a690611505701abd68a13c3d5e34` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_58fe670f2353a690611505701abd68a13c3d5e34_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/recurring-budget` | `c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/fix-compat` | `b8819e15d00294acbb8397a12d1f23d57b1cce45` | `24626a98c0c2f73f07da87e7d7835d47a5801588` | [NO APROBADA](REVISION_b8819e15d00294acbb8397a12d1f23d57b1cce45_24626a98c0c2f73f07da87e7d7835d47a5801588.md) |

Nueva revisión de **claude/fix-compat `b8819e1`**: diff completo de 81 archivos, con 75 blobs idénticos ya examinados y seis archivos cambiados cuyo incremento se revisó. Se adjuntan diff íntegro, manifiesto, logs publicados y comprobación acotada del patrón de negativos.

**FC6 y FC7 corregidos** para los casos señalados: calendario hablado con año 0000 y signos + repetidos. FC1/FC2/FC3/FC5 mantienen las correcciones previamente aceptadas. **FC4 ALTO permanece parcial:** -USD100 y -US$ 100 con un espacio ya se detectan, pero -US$ seguido de dos espacios o tabuladores y 100 todavía elude el filtro. **FC8 MEDIO sigue pendiente:** conversión/redondeo fuera de money.ts. Hay evidencia publicada de 24 suites/1 094 pruebas y tsc exit 0 para `556dcd5`; la cabecera solo cambia el documento de evidencia. Nube no ejecutó la suite ni compiló la app.

Se conservan los antecedentes de `f9fdaae`, `7fdb4f5`, `fb6163b` y `b874b3d`. Las siete cabeceras restantes no cambiaron; no se repiten sus avisos ni se les trasladan los resultados de fix-compat. Actions/check-runs de la nueva cabecera: cero; los logs generales sí están publicados y ligados a código idéntico. Las solicitudes concretas de corrección y regresión figuran en el expediente.

El informe de Etapa 1 conserva el blob `13ff5eeddc13a8b024e0fcd563454e0bcdf708d4`, ya revisado. Su revisión y aprobación técnica exclusiva de `839e2b3` se conservan; faltan las pruebas físicas y auditoría externa final para cerrar la etapa. No hay otro informe de etapa en el árbol consultado y no se deduce una entrega de los módulos presentes.

[Registro estructurado](SEGUIMIENTO_CLAUDE.json). Deduplicación por rama/cabecera/merge-base. La nueva revisión responde a cambios reales de implementación/pruebas, no al mero avance de master por documentación. No se fusionaron ramas, no se modificó producto ni licencia, no se compiló/publicó la app y no se enviaron mensajes a terceros.
