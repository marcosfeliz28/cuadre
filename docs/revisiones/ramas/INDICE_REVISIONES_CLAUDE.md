# Seguimiento independiente de ramas Claude

Consulta de GitHub: 15 de octubre de 2026. Rama predeterminada: `master`, consultada en `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`. Código de referencia: `839e2b33592507350155b6d23be6b451170d1de2` (SQL v7).

Enumeración paginada: página 1, nueve ramas (ocho claude/* y master); página 2, vacía, con per_page=100. Las ocho ramas conservan **NO APROBADA**. Las revisiones anteriores parciales siguen identificando su contenido pendiente y no se convierten en completas por este registro.

| Rama | Cabecera | Merge-base | Revisión |
|---|---|---|---|
| `claude/audit-seguimiento` | `f279ce76ec3215fd81b98267b81831fb839a03dd` | `07e63a91d32b51d04c38b01f1cc0ea94b7046e86` | [NO APROBADA](REVISION_f279ce76ec3215fd81b98267b81831fb839a03dd_07e63a91d32b51d04c38b01f1cc0ea94b7046e86.md) |
| `claude/backup` | `74f9c0089856ce293d759812ddf1186c118a4731` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_74f9c0089856ce293d759812ddf1186c118a4731_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/importer` | `049d8b378d89efa8f180b61c8eccf004971a1794` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_049d8b378d89efa8f180b61c8eccf004971a1794_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/integration-v2` | `29ce288d612c5b87ea76f8b780be68a61c090d6a` | `4b286d0d95dc94ea7be8a83f808d9b702dc30bac` | [NO APROBADA](REVISION_PRELIMINAR_CLAUDE_INTEGRATION_V2.md) |
| `claude/parser` | `6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/receipt` | `58fe670f2353a690611505701abd68a13c3d5e34` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_58fe670f2353a690611505701abd68a13c3d5e34_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/recurring-budget` | `c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/fix-compat` | `7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc` | `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba` | [NO APROBADA](REVISION_7fdb4f5ad3b23a30fab0bd2292e740a41e1ba1cc_4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba.md) |

La nueva revisión de **claude/fix-compat `7fdb4f5`** comprende los 81 archivos completos y adjunta el diff íntegro, manifiesto de blobs y copia de las salidas publicadas. La migración y validación de respaldos corrigen FC1/FC2 y se alinean con v7. Hay logs de 24 suites/1 010 tests y TypeScript sobre `909180b`: la cabecera solo añade esos logs, con el mismo código/configuración. Nube no los ejecutó en esta consulta.

**Bloqueos de esa versión:** FC3 ALTO (hash derivado del análisis), FC4 ALTO (negativo convertido en gasto positivo), FC5 ALTO (tasa DOP distinta de 1 aceptada en respaldo), y FC6–FC8 MEDIOS (calendario, formatos inválidos de importación y redondeo fuera del módulo común). El autor debe corregirlos y publicar las regresiones con salida real. La lectura estática completa no equivale a aceptación del cambio ni de una etapa.

Se conservan como antecedentes los expedientes de `fb6163b` y `b874b3d` en el registro. Las otras siete cabeceras no cambiaron: no se repiten sus solicitudes ni se trasladan a ellas los resultados de fix-compat. Actions/checks de la nueva cabecera: cero; los logs anteriores sí están publicados en el repositorio.

El informe de Etapa 1 mantiene el blob `13ff5eeddc13a8b024e0fcd563454e0bcdf708d4`, ya revisado. Se conserva su aprobación técnica exclusiva de `839e2b3`; faltan las pruebas físicas y auditoría externa final para cerrar la etapa. No hay otro informe de etapa en el árbol consultado y no se declara entregado por la presencia de módulos.

[Registro estructurado](SEGUIMIENTO_CLAUDE.json). La deduplicación usa rama/cabecera/merge-base. Un movimiento propio de documentación no exige otra revisión por sí mismo. Cada expediente mantiene su destino de implementación histórico; el de la nueva cabecera usa v7. No se fusionaron ramas, no se modificó producto ni licencia, no se compiló/publicó la app y no se enviaron mensajes a terceros.
