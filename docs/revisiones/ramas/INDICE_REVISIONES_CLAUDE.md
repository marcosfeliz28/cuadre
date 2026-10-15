# Seguimiento independiente de ramas Claude

Consulta de GitHub: 15 de octubre de 2026. Rama predeterminada: `master`. Implementación de referencia: `f47abf794bdc43ba0afe04cba4a341ae1567c3a6`.

Se enumeraron ramas con `per_page=100`: página 1, nueve ramas (ocho claude/* y master); página 2, vacía. No se omitieron páginas. Las ocho versiones quedan **NO APROBADAS**. Las revisiones parciales identifican expresamente el contenido todavía sin examen; ninguna se presenta como auditoría completa por haber obtenido el diff.

| Rama | Cabecera | Merge-base | Revisión |
|---|---|---|---|
| `claude/audit-seguimiento` | `f279ce76ec3215fd81b98267b81831fb839a03dd` | `07e63a91d32b51d04c38b01f1cc0ea94b7046e86` | [NO APROBADA](REVISION_f279ce76ec3215fd81b98267b81831fb839a03dd_07e63a91d32b51d04c38b01f1cc0ea94b7046e86.md) |
| `claude/backup` | `74f9c0089856ce293d759812ddf1186c118a4731` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_74f9c0089856ce293d759812ddf1186c118a4731_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/fix-compat` | `fb6163b232ef38cc976854490e0d2462fcff0e5a` | `4ab542732208c3a40105aca17640ee77bd8427e4` | [NO APROBADA](REVISION_fb6163b232ef38cc976854490e0d2462fcff0e5a_4ab542732208c3a40105aca17640ee77bd8427e4.md) |
| `claude/importer` | `049d8b378d89efa8f180b61c8eccf004971a1794` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_049d8b378d89efa8f180b61c8eccf004971a1794_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/integration-v2` | `29ce288d612c5b87ea76f8b780be68a61c090d6a` | `4b286d0d95dc94ea7be8a83f808d9b702dc30bac` | [NO APROBADA](REVISION_PRELIMINAR_CLAUDE_INTEGRATION_V2.md) |
| `claude/parser` | `6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/receipt` | `58fe670f2353a690611505701abd68a13c3d5e34` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_58fe670f2353a690611505701abd68a13c3d5e34_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/recurring-budget` | `c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a_486a04454df03ca567dab8db1b1534f1591034ea.md) |

Hallazgo prioritario: `claude/fix-compat` descarta tombstones al migrar respaldos v3 y su validador v5 rechaza un estado legado que SQL v5 conserva. También hay incompatibilidades de parser, hash de archivo y esquema en ramas antiguas. El destino actual y la nueva cabecera fix-compat usan esquema 6; la coincidencia nominal no resuelve la preservación del historial. Los documentos separan lectura estática, evidencia declarada y comprobaciones sin realizar.

GitHub no aporta Actions/checks de estas cabeceras. Durante la verificación final fix-compat avanzó a fb6163b. Se revisó ese SHA por separado: el esquema nominal ya coincide con v6, pero persisten la eliminación de historial y su rechazo en validación. Se conserva la revisión de b874b3d como antecedente.

Solo integration-v2 tiene un resumen publicado por PC para su SHA; no cubre fix-compat. Las solicitudes concretas de logs están en cada revisión. No se han enviado mensajes a terceros ni se han fusionado ramas.

Etapa 1: la revisión técnica de f47abf7 es APROBAR CON CAMBIOS; el cierre sigue pendiente de binarios, pruebas físicas y auditoría externa aplicable. Ningún resultado se transfiere a estas ramas.

[Registro estructurado](SEGUIMIENTO_CLAUDE.json). La clave de deduplicación es rama/cabecera/merge-base, con el destino de implementación y evidencia identificados. No repetir avisos por los mismos datos ni por movimientos de master exclusivos de documentación. Una evidencia nueva o un cambio relevante de implementación sí obliga a reevaluar la compatibilidad.
