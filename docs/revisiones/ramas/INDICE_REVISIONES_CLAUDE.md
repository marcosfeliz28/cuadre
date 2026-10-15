# Seguimiento independiente de ramas Claude

Consulta de GitHub: 15 de octubre de 2026. Rama predeterminada master consultada en `573df4a5b3b66ab2ad80fbcb44b5a3458305cc24`. Producto de referencia: `839e2b33592507350155b6d23be6b451170d1de2`, SQL v7.

Enumeración paginada per_page=100: página 1 diez ramas (nueve claude/* y master); página 2 vacía. Se revisaron dos cabeceras nuevas. Las siete restantes conservan sus expedientes y límites, sin avisos repetidos.

| Rama | Cabecera exacta | Base exacta | Revisión |
|---|---|---|---|
| `claude/audit-seguimiento` | `f279ce76ec3215fd81b98267b81831fb839a03dd` | `07e63a91d32b51d04c38b01f1cc0ea94b7046e86` | [NO APROBADA](REVISION_f279ce76ec3215fd81b98267b81831fb839a03dd_07e63a91d32b51d04c38b01f1cc0ea94b7046e86.md) |
| `claude/backup` | `74f9c0089856ce293d759812ddf1186c118a4731` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_74f9c0089856ce293d759812ddf1186c118a4731_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/importer` | `049d8b378d89efa8f180b61c8eccf004971a1794` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_049d8b378d89efa8f180b61c8eccf004971a1794_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/integration-v2` | `29ce288d612c5b87ea76f8b780be68a61c090d6a` | `4b286d0d95dc94ea7be8a83f808d9b702dc30bac` | [NO APROBADA](REVISION_PRELIMINAR_CLAUDE_INTEGRATION_V2.md) |
| `claude/parser` | `6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_6f966a29701b22f1c4fb4ca8ef66eb1a8b00cfb5_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/receipt` | `58fe670f2353a690611505701abd68a13c3d5e34` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_58fe670f2353a690611505701abd68a13c3d5e34_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/recurring-budget` | `c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a` | `486a04454df03ca567dab8db1b1534f1591034ea` | [NO APROBADA](REVISION_c6911fa3ac3db3da72bc5ff64ce0e10353ff4c5a_486a04454df03ca567dab8db1b1534f1591034ea.md) |
| `claude/fix-compat` | `9d0b544740327a0ee29338efe7f054f6a495d284` | `a3817489027343433004641c6223a7cf799898f1` | [APROBAR TÉCNICAMENTE; INTEGRACIÓN BLOQUEADA](REVISION_9d0b544740327a0ee29338efe7f054f6a495d284_a3817489027343433004641c6223a7cf799898f1.md) |
| `claude/audit-etapa1` | `404d47e0f379f0632bb1cb3e24359288b82ad14e` | `a3817489027343433004641c6223a7cf799898f1` | [NO APROBADA](REVISION_404d47e0f379f0632bb1cb3e24359288b82ad14e_a3817489027343433004641c6223a7cf799898f1.md) |

**fix-compat 9d0b544:** FC8 cerrado técnicamente; 82 archivos de diff íntegro, 76 blobs idénticos ya examinados y seis nuevos/cambiados revisados. Logs publicados de 24 suites/1 103 pruebas y tsc exit 0 para 86b9651, evidencia 85606a9; la diferencia de producto hasta la cabecera es nula. Nube comprobó los cuerpos monetarios de forma acotada, sin repetir Jest ni compilar la app.

**Integración BLOQUEADA hasta decisión explícita de Marcos en el chat de PC.** La frase del autor «autorizado por Marcos» no acredita permiso; un aviso previo y el issue tampoco lo conceden. No se autoriza integrar, modificar money.ts o avanzar por el veredicto técnico. Debe corregirse esa afirmación documental.

**audit-etapa1 404d47e:** auditoría externa publicada y atribuida a Claude, pero expediente NO APROBADO: faltan salidas reales completas y hay afirmaciones de ausencia de pruebas que contradicen la prueba de sembrado y el harness público del proveedor/saveTransaction. El expediente contrasta M1–M5/B2/B3 con código y fuentes, sin inventar resultados físicos.

Las aprobaciones anteriores solo valen para sus versiones. Se conservan todas las revisiones históricas de fix-compat. El informe de Etapa 1 conserva blob `efd34d9561541702af1fc3e4e1cb4b131c190c3a`, ya registrado; la etapa sigue abierta, con PF-01–PF-24, TestFlight y aceptación final de auditoría pendientes. No hay informe de etapa posterior en el árbol consultado.

[Registro estructurado](SEGUIMIENTO_CLAUDE.json). [Buzón autorizado #2](https://github.com/marcosfeliz28/cuadre/issues/2): las respuestas @nube se vinculan a SHA y no sustituyen las revisiones. Sin fusiones, escrituras de producto/licencia, builds o mensajes fuera de ese buzón.
