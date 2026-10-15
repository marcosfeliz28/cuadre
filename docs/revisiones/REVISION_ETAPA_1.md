# REVISIÓN INDEPENDIENTE INCREMENTAL — Etapa 1, M1/M2

Fecha: 15 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad y alcance

- Rama predeterminada resuelta en GitHub: master.
- **Commit evaluado: `4f78a39cdfcea07dc53f5537cda8ab9631d671cb`. Padre/base: `fd20619b5a5d90314ded00df0dcd83624a16ada5`.**
- **Informe consultado: `docs/informes/INFORME_ETAPA_1.md`, blob `efd34d9561541702af1fc3e4e1cb4b131c190c3a`.** No cambió en esta entrega: sigue describiendo el código anterior, 93 pruebas y el APK de 4bbb616. No se presenta como informe actualizado de 4f78a39.
- [Diff completo](evidencias/etapa-1-4f78a39/DIFF_COMPLETO.patch) y [GitHub](https://github.com/marcosfeliz28/cuadre/compare/fd20619b5a5d90314ded00df0dcd83624a16ada5...4f78a39cdfcea07dc53f5537cda8ab9631d671cb): **cuatro archivos, 55 inserciones y seis eliminaciones**, todos examinados completos y en contexto. Solo money.ts, TransactionModal y sus pruebas; sin cambios de dependencias, lockfile, esquema, seguridad, repositorios, licencia o módulos Claude.
- Instrucciones del mismo SHA: AGENTS `e0bfc708d42164db1c0fdbab65f2b87c96a8d75b`, GUIA `0cbddc2b04ce82fc5cf36fc27afde1ee6b5afdce`, SISTEMA `e4125c9e3776a33a395160b63ba0404300e71c68`, DECISIONES_V3_2 `0240977cb42df54b5b69530fbb0e5af5b56bbad0`.
- Se atiende la solicitud expresa de revisar la autorización limitada M1/M2 comunicada por Marcos en el chat PC. No se extrapola a FC8, integración de ramas o dependencias.
- Antecedentes conservados: [revisión anterior de master](https://github.com/marcosfeliz28/cuadre/blob/fd20619b5a5d90314ded00df0dcd83624a16ada5/docs/revisiones/REVISION_ETAPA_1.md), [aprobación técnica de 839e2b3](https://github.com/marcosfeliz28/cuadre/blob/4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba/docs/revisiones/REVISION_ETAPA_1.md) y sus harness/salidas, que permanecen en el repositorio. Sus ejecuciones no se trasladan a este nuevo código.

## 1. Veredicto

**APROBAR CON CAMBIOS la entrega incremental exacta de 4f78a39.** M1 queda corregido en el rechazo seguro del parser y M2 en el formato editable; faltan la entrega actualizada de evidencia PC y una precisión del mensaje de recuperación.

No se identificó un nuevo CRÍTICO o ALTO. La aprobación anterior de 839e2b3 conserva su alcance histórico y no se extiende automáticamente a este commit. Las comprobaciones propias de Nube se limitan a funciones puras y lectura del formulario; no acreditan suite completa, UI instalada, binario o pruebas físicas.

**Etapa 1 sigue abierta. No integrar Claude, actualizar dependencias ni avanzar de etapa por esta revisión.** El APK 39dec9ea y su inspección corresponden a 4bbb616/839e2b3: no contienen M1/M2 de 4f78a39 ni validan su comportamiento.

## 2. Correcciones verificadas

### M1 — rechazo de entrada ambigua

money.ts rechaza un único punto/coma seguido de exactamente tres cifras cuando el grupo inicial tiene de una a tres cifras: es precisamente el patrón que el parser anterior aceptaba como miles. Entradas con grupos iniciales más largos ya se rechazan por formato; no se descubrió una variante aceptada silenciosamente por ese límite del patrón.

Se comprobaron 1,200; 1.200; 10,555; 10.555; prefijo RD$; sufijo USD; 0.001 y 999.999: todas lanzan el error de ambigüedad. Siguen aceptándose 1200, 1,200.00, 1.200,00, 10555, 10,555.00, 10.555,00 y 10.55 con sus valores exactos, además de grupos múltiples y espacios válidos. No se trunca ni redondea una intención ambigua.

**Traza estática de UX:** submit llama al parser antes de saveTransaction. Al lanzar, entra en Alert.alert y finally libera saving; no llama a saveTransaction ni onClose y el texto permanece para corregirlo. Esto acredita la ruta de código, no que se haya tocado el formulario en un teléfono.

La petición comunicada autoriza rechazar y exigir forma explícita; no se atribuye la autorización al issue ni a una frase de Claude. No se altera la sintaxis de tasas de seis decimales.

### M2 — formato editable exacto

formatMinorForInput valida un entero no negativo y acotado, divide y obtiene resto con BigInt y devuelve exactamente dos decimales. TransactionModal lo utiliza en lugar de amountMinor/100.toFixed(2); formatRateMicros se mantiene independiente.

Pasaron los extremos 0, un centavo y MAX_SAFE_MINOR, guardas de negativos/no enteros/fuera de rango y **105 000 comprobaciones de parseo→formato→parseo sin pérdida**, incluyendo 100 000 enteros pequeños y 5 000 muestras deterministas hasta el tope. US$10 a tasa 60 conserva 60 000 centavos DOP; una tasa histórica de seis decimales conserva sus micros.

Las pruebas añadidas cubren rechazo, alternativas explícitas y extremos del formateador. El control arquitectónico inspecciona el texto del formulario y evita reintroducir toFixed; es un control estructural, no una prueba de ejecución de React Native.

## 3. Hallazgos y pendientes por severidad

### M1M2-E1 — MEDIO — informe y salidas reales de PC pendientes

El commit solo modifica cuatro archivos de producto/pruebas. El informe conserva blob `efd34d9561541702af1fc3e4e1cb4b131c190c3a`, con 93 pruebas y versión anterior. [Comentario de PC](https://github.com/marcosfeliz28/cuadre/issues/2#issuecomment-6197352010) publica resúmenes «109/109, typecheck 0, Doctor 20/21». La solicitud delegada añade 66/66 dirigidas. No están las salidas completas nuevas, comandos exactos, entorno ni sus códigos de salida como evidencia persistente para 4f78a39. Actions/check-runs consultados: cero.

**PC debe publicar:** informe actualizado; logs de las 66 dirigidas y 109 completas, typecheck y Doctor, con SHA, comandos, entorno y exits. Para salida silenciosa, explicitar salida vacía y exit. No trasladar a este SHA los 93 tests de la auditoría a381748 ni los 1 103 de fix-compat.

Doctor **20/21 es una declaración de PC, no un check verde independiente**. Según PC espera expo ~57.0.30/router ~57.0.28 frente a 57.0.29/57.0.27. Adjuntar la salida exacta para comprobar que ese es el único fallo. La autorización limitada no permite actualizar dependencias: registrar la limitación y tratar cualquier cambio de versiones por separado. Nube no ejecutó Doctor ni actualizó paquetes.

### M1M2-E2 — MEDIO — la instrucción «añade .00» no sirve para todos los separadores

El error dice «escribe los miles sin separador o añade .00». La segunda opción funciona para 10,555→10,555.00, pero seguirla literalmente en 10.555 produce 10.555.00, que el mismo parser rechaza. Se comprobó ese resultado con el cuerpo original.

Hay una alternativa segura ya indicada (quitar separadores); no se afirma corrupción ni se reabre M1 como guardado silencioso. PC debe precisar el mensaje con ejemplos válidos para ambos formatos y para la intención decimal, manteniendo el rechazo. Añadir una regresión del mensaje/flujo de corrección proporcional al cambio.

## 4. Evidencia propia y límites

[Comprobación reproducible y resultados](evidencias/etapa-1-4f78a39/COMPROBACION_DINERO.json): cuerpos exactos de money.ts evaluados en el aislado JavaScript de la herramienta, retirando solo anotaciones TypeScript/export. **38 ejemplos y 105 000 ida/vuelta, todos satisfactorios.** Se conserva la fuente transformada y cada resultado observado; la comprobación de la instrucción .00 evidencia E2.

**No es una ejecución de Jest, Node, Hermes, Expo o la app.** No se repitieron tests, typecheck, Doctor, exportaciones ni compilaciones. No se presenta 109/109 como ejecución de Nube ni como log publicado que no existe.

[Manifiesto](evidencias/etapa-1-4f78a39/MANIFIESTO.json) con commits, blobs de los cuatro archivos, diff completo y separación de evidencia declarada/verificada.

## 5. Controles completos y alcance

| Control | Resultado |
|---|---|
| Dinero | Rechazo seguro nuevo y formato entero exacto verificados; conversión USD/DOP y tasas conservadas. La UX debe corregir E2. |
| Persistencia/migraciones | Sin cambios en v7, conexión con clave, cola o repositorios. El parser falla antes de escribir. La defensa DOP/tasa/base observada en M3 no se corrige en este alcance. |
| Libros | Sin cambios en filtros, proveedor o permisos; siguen vigentes los controles previos y PF-18/PF-23 pendientes. |
| Seguridad | SecureStore, bloqueo, AppState y permisos no cambian. B2/B3 no se dan por resueltos ni se convierten en fallos físicos demostrados. |
| Pruebas | Regresiones de funciones/arquitectura presentes; evidencia completa PC pendiente en E1. No se deduce un resultado de ejecución del número de tests escritos. |
| Alcance | Únicamente M1/M2, sin Claude ni dependencias. No se implementan etapas futuras. |
| Tiendas | app.json/eas.json y lockfile sin cambios. No se acredita un nuevo binario, privacidad, publicador, cifrado exportable o TestFlight. |

## 6. Ramas y auditoría externa

Se enumeraron 11 ramas en la página 1 (10 claude/*), página 2 vacía. Nuevos expedientes:

- [Auditoría corregida 230b595](ramas/REVISION_230b595c148e32e56ff1f79e2697127ec14d480b_a3817489027343433004641c6223a7cf799898f1.md), base a381748: AE1/AE2 cerrados con fuentes/logs publicados; aceptación documental con precisión menor de conteo. Sus 93 pruebas son del producto anterior, no de 4f78a39. No es auditoría física ni cierre de etapa.
- [Plan 7a47aed](ramas/REVISION_7a47aed606684163da08b24a195e4bd76727f822_fd20619b5a5d90314ded00df0dcd83624a16ada5.md), base fd20619: solo preparación documental. No entrega ni autoriza Etapas 2/3.

fix-compat 9d0b544 no cambió y conserva su veredicto técnico **contra a381748**, con integración bloqueada. El cambio real de política del parser en 4f78a39 impide trasladar esa aprobación a una integración nueva: tests/money-strict de la rama todavía espera que 1,200 y 1.200 sean aceptados. Debe reconciliarse la política, pruebas y diff de integración cuando Marcos la autorice; no se crea una revisión duplicada de la misma pareja de SHAs.

## 7. Instrucciones para PC, decisiones y pruebas manuales

1. Publicar E1 y ajustar E2 dentro del alcance autorizado, con nuevo SHA cuando cambie producto.
2. Mantener separada la autorización limitada de M1/M2 de cualquier permiso de integrar FC8/Claude o modificar dependencias. Este veredicto no concede esos permisos.
3. Registrar un candidato correspondiente al código final revisado cuando proceda; no reutilizar el APK 39dec9ea para dar por probados estos cambios.
4. Conservar M3, B2/B3, documentación de tiendas y las demás puertas, según sus alcances y reproducciones pendientes. No reescribir migraciones históricas ni actualizar paquetes por fuerza.
5. Completar PF-01–PF-24 y auditoría final sobre la versión final; no pasar de etapa.

No se necesita una nueva decisión de Marcos para publicar esta revisión. Cualquier propuesta fuera de la autorización M1/M2 conserva su decisión separada, incluidos publicador/Apple y dependencias.

En Android/iPhone, sobre un binario identificado de la versión final: intentar 10.555 y 1,200, comprobar aviso y ausencia de escritura/cierre; corregir a 10555 o formatos explícitos válidos y guardar; editar un centavo, el límite y US$10/tasa 60 sin pérdida, conservar tasas históricas, reembolsos y totales separados; repetir modo avión, persistencia, bloqueo, letra grande y modo oscuro. **No realizadas por Nube.** Los controles técnicos PF-19–24 requieren preparación identificada de PC; el plan y los logs no los sustituyen.

## 8. Buzón y preservación

Solicitud atendida: [comentario 6197352010](https://github.com/marcosfeliz28/cuadre/issues/2#issuecomment-6197352010), updated_at 2026-10-15T16:45:30Z. Se responde tras verificar el guardado, con el SHA completo; el comentario no sustituye este expediente ni autoriza etapas.

Solo se publica documentación del revisor. Sin producto, dependencias, licencia, fusiones, builds o mensajes fuera del buzón expresamente autorizado.
