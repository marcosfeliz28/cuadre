# Seguimiento independiente de ramas Claude

Consulta de GitHub: 15 de octubre de 2026. Rama predeterminada master y código incremental consultados en `4f78a39cdfcea07dc53f5537cda8ab9631d671cb`. Etapa 1 activa, SQL v7.

Enumeración paginada per_page=100: página 1 once ramas (diez claude/* y master); página 2 vacía. Dos cabeceras nuevas revisadas; ocho conservan su expediente y límites. No se repiten revisiones de la misma pareja por commits documentales de Nube.

| Rama | Cabecera exacta | Base exacta | Revisión |
|---|---|---|---|
| `claude/audit-etapa1` | `230b595c148e32e56ff1f79e2697127ec14d480b` | `a3817489027343433004641c6223a7cf799898f1` | [APROBAR CON CAMBIOS DOCUMENTALES](REVISION_230b595c148e32e56ff1f79e2697127ec14d480b_a3817489027343433004641c6223a7cf799898f1.md) |
| `claude/audit-seguimiento` | `f279ce76ec3215fd81b98267b81831fb839a03dd` | `07e63a91d32b51d04c38b01f1cc0ea94b7046e86` | [NO APROBADA](REVISION_f279ce76ec3215fd81b98267b81831fb839a03dd_07e63a91d32b51d04c38b01f1cc0ea94b7046e86.md) |
| `claude/backup` | `74f9c0089856ce293d759812ddf1186c118a4731` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_74f9c0089856ce293d759812ddf1186c118a4731_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/fix-compat` | `9d0b544740327a0ee29338efe7f054f6a495d284` | `a3817489027343433004641c6223a7cf799898f1` | [TÉCNICA EN BASE ANTERIOR; INTEGRACIÓN BLOQUEADA](REVISION_9d0b544740327a0ee29338efe7f054f6a495d284_a3817489027343433004641c6223a7cf799898f1.md) |
| `claude/importer` | `049d8b378d89efa8f180b61c8eccf004971a1794` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_049d8b378d89efa8f180b61c8eccf004971a1794_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/integration-v2` | `29ce288d612c5b87ea76f8b780be68a61c090d6a` | `4b286d0d95dc94ea7be8a83f808d9b702dc30bac` | [NO APROBADA](REVISION_PRELIMINAR_CLAUDE_INTEGRATION_V2.md) |
| `claude/parser` | `6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/plan-etapas-2-3` | `7a47aed606684163da08b24a195e4bd76727f822` | `fd20619b5a5d90314ded00df0dcd83624a16ada5` | [APROBAR CON CAMBIOS DOCUMENTALES](REVISION_7a47aed606684163da08b24a195e4bd76727f822_fd20619b5a5d90314ded00df0dcd83624a16ada5.md) |
| `claude/receipt` | `58fe670f2353a690611505701abd68a13c3d5e34` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_58fe670f2353a690611505701abd68a13c3d5e34_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/recurring-budget` | `c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a_486a04454df03ca567dab8db1b1534f1591034ea.md) |

**audit-etapa1 230b595:** AE1/AE2 cerrados con fuentes corregidas y salidas reales del autor: ocho suites/93 pruebas, tsc 0, npm audit 41 vulnerabilidades y exit 1. Son del código a381748, no de M1/M2 en 4f78a39. Aceptación documental con corrección menor del conteo «2» a tres líneas. Se conserva el rechazo histórico de 404d47e.

**plan-etapas-2-3 7a47aed:** documento de preparación, 43 líneas añadidas; APIs y puertas contrastadas por Nube. Precisar autorización limitada M1/M2, target nuevo, confirmación de suggestExclude y puertas acumulativas. No entrega Etapas 2/3 ni permite comenzar su implementación o integrar.

**fix-compat 9d0b544:** conserva aprobación técnica de FC8 contra a381748, con logs publicados de 24 suites/1 103 pruebas y tsc 0 para 86b9651; diferencia de producto nula hasta la cabecera. **Integración BLOQUEADA hasta decisión explícita de Marcos en el chat PC.** La afirmación del autor no acredita permiso. La autorización comunicada para M1/M2 solo cubre esos cambios de PC, sin integrar FC8 o actualizar dependencias. El parser nuevo de master rechaza 1,200/1.200 mientras la rama todavía los acepta: hace falta reconciliar semántica y pruebas contra el target de una integración autorizada. La aprobación previa no se traslada al target nuevo.

Las siete ramas antiguas NO APROBADAS conservan exactamente su seguimiento; no se declaran completamente revisadas cuando faltan lecturas o logs.

[Etapa 1](../REVISION_ETAPA_1.md): APROBAR CON CAMBIOS el incremento M1/M2 exacto 4f78a39; faltan informe/logs PC y precisión del mensaje de corrección. El informe mantiene blob `efd34d9561541702af1fc3e4e1cb4b131c190c3a`; no es una entrega nueva de 4f78a39. El APK anterior corresponde a 4bbb616/839e2b3. Etapa abierta, sin pruebas físicas realizadas por Nube ni cierre de auditoría sobre el nuevo producto. No hay informe de etapa posterior en el árbol consultado.

[Registro estructurado](SEGUIMIENTO_CLAUDE.json), con diez versiones actuales y siete históricas. [Buzón autorizado #2](https://github.com/marcosfeliz28/cuadre/issues/2): respuestas solo a comentarios que comiencen con @nube, identificados por id/updated_at y vinculados a SHA. Sin fusiones, producto, licencia, dependencias, builds o avance de etapa.
