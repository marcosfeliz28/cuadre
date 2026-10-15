# Coordinación compartida de Cuadre

## Estado confirmado

- Repositorio privado: https://github.com/marcosfeliz28/cuadre
- Rama predeterminada actual: `master`.
- La PC publicó inicialmente `1f7536e0bd5a97c46aeb13ad7ec5788feee6c0a3`.
- La licencia propietaria se publicó aparte en `a3f27744f5a6c37bec5518004aee2502b01eac12`, mensaje `chore: licencia propietaria`. El revisor comprobó su contenido y los campos UNLICENSED/private de package.json.
- La revisión independiente inicial se publicó en `66ab0146a7175ae710047ef65c723aef4e1b76cb`: [REVISION_ETAPA_1.md](revisiones/REVISION_ETAPA_1.md).
- Se confirmó como activa la tarea de ChatGPT **Revisar avances de Cuadre**, con comprobación horaria de informes nuevos. Si no hay informe nuevo, no debe emitir notificaciones de revisión.

Este documento adapta el intercambio de informes por petición de Marcos. No sustituye GUIA.md, SISTEMA.md ni DECISIONES_V3_2.md; conserva los roles y las puertas de aceptación.

## Quién hace qué

- **Codex PC:** implementa, ejecuta pruebas, prepara builds y genera el informe de cada etapa.
- **ChatGPT nube:** consulta las versiones publicadas, revisa sus evidencias y los archivos críticos, y guarda el veredicto y las correcciones en documentación. No implementa la app.
- **Marcos:** autorizaciones interactivas, decisiones de producto y pruebas en iPhone y Android.
- **Claude:** auditor externo previsto al terminar las Etapas 1, 3 y 6. No está conectado a esta conversación; no se ha enviado ni recibido una auditoría suya.

## Entrega y correcciones

1. PC sincroniza los cambios remotos conservando el trabajo local y sin force-push ni descartes. Antes de continuar, consulta `docs/revisiones/REVISION_ETAPA_1.md`.
2. PC corrige primero el fallo monetario crítico R1 y después los restantes hallazgos de la revisión. Trabaja únicamente en la Etapa 1.
3. PC publica `docs/informes/INFORME_ETAPA_1.md` en `master`, con las diez secciones del sistema, salidas reales, versión de la implementación y pendientes. Al corregir, también actualiza el informe.
4. Nube resuelve el commit publicado y el blob SHA del informe. Consulta los archivos de esa misma versión y guarda `docs/revisiones/REVISION_ETAPA_N.md`.
5. Cada revisión identifica commit e informe evaluados. Un mismo blob de informe ya revisado no genera revisiones o avisos repetidos. Si el informe cambia mientras se revisa, no se publica el veredicto antiguo como vigente.
6. PC consulta la revisión remota y repite las correcciones y la entrega de evidencias dentro de la misma etapa.
7. La aprobación del revisor, las pruebas físicas de Marcos y las auditorías externas aplicables siguen siendo necesarias antes de avanzar. La tarea no declara terminado lo que no se ha verificado.

Si en el futuro se cambia de rama predeterminada o se decide entregar informes mediante otra rama, hay que actualizar la coordinación para que todas las sesiones consulten la misma entrega.

## Límites de la automatización

La tarea puede consultar los informes publicados y escribir una revisión. No inicia, controla ni reanuda la sesión de Codex PC. La PC debe estar activa y publicar su trabajo para que exista una entrega revisable.

La tarea tampoco inicia sesión en Expo/Apple/Google, instala builds en los teléfonos ni ejecuta la auditoría de Claude. Ante un bloqueo de acceso informa el error real; no inventa resultados ni cambia los permisos de las cuentas.

## Mensaje de continuación para la PC

> Sincroniza origin/master conservando todo el trabajo local y lee docs/COORDINACION_NUBE_PC.md y docs/revisiones/REVISION_ETAPA_1.md. Corrige los hallazgos de la Etapa 1, empezando por R1. Ejecuta los controles exigidos por AGENTS.md y publica docs/informes/INFORME_ETAPA_1.md con salidas reales y la versión de implementación. Conserva el commit separado de licencia propietaria y no avances de etapa hasta cumplir las puertas de aceptación.

## Ramas claude/* — regla obligatoria de Marcos

Las ramas `claude/*` pasan la misma revisión independiente completa. Se exige el hash exacto de cabecera, una base identificada por SHA, el diff completo y la salida real de pruebas/checks relevantes para esa versión. El nombre o autor de la rama no constituye evidencia ni aprobación.

El revisor obtiene directamente de GitHub los hashes y el diff disponibles. Cuando falten registros de ejecución, solicita al constructor o autor que los publique con comandos, entorno y versión. La solicitud queda en el documento de revisión; no se requiere que Marcos copie información ya accesible. Una rama con evidencia incompleta queda **no aprobada**.

La base preferente es el merge-base entre la cabecera de la rama y la rama predeterminada, identificado expresamente. Si se elige otra base relevante, se explica el motivo. El revisor examina el diff completo y los archivos necesarios de ambas versiones; un listado de nombres o un resultado truncado no acredita revisión completa.

La revisión se guarda en la rama predeterminada, bajo `docs/revisiones/ramas/`, con identificación por SHA de cabecera y SHA de base. No se modifica la propia rama `claude/*` para guardar su revisión. Los cambios exclusivos de documentación de revisión en la rama predeterminada no invalidan por sí solos una revisión ya realizada ni generan un bucle de revisiones.

La tarea **Revisar avances de Cuadre** fue ampliada y confirmada como activa para incluir estas ramas. Cada nueva versión requiere su propia evaluación; no hay aprobación por confianza, fusión automática ni aprobación heredada por commits posteriores.


## Buzón compartido — ampliación expresa de Marcos del 15 de octubre de 2026

En cada comprobación, Nube consulta con paginación los comentarios nuevos del [issue #2](https://github.com/marcosfeliz28/cuadre/issues/2), además de informes y ramas. Atiende los textos que, tras espacios iniciales, empiezan con `@nube`. Codex atiende `@codex`; no se interpretan respuestas automáticas del conector o menciones a otros roles como tareas para Nube.

Marcos autoriza expresamente responder a esos comentarios **en ese mismo issue #2**, con el SHA completo evaluado, el comentario original y el resultado/enlace del expediente. Esta es una excepción concreta al límite general de mensajes a terceros; no habilita otros canales ni controla o reanuda sesiones ajenas.

El seguimiento persistente se guarda en `docs/revisiones/BUZON_ISSUE_2.json`, por id y updated_at. Antes de responder se consulta lo ya publicado; la respuesta incorpora un marcador estable con esos dos datos. Solo se marca atendida después de verificar que se publicó; si falla el registro, el marcador evita duplicarla. Ediciones relevantes del comentario requieren nueva evaluación.

Un comentario no sustituye la revisión por SHA ni autoriza etapas, fusiones, cambios de permisos o de money.ts/types.ts. La integración de fix-compat sigue bloqueada hasta decisión explícita de Marcos en el chat de PC; la frase de autorización del autor y el aviso previo no acreditan esa decisión. Nube revisa y documenta, sin implementar.

La tarea periódica «Revisar avances de Cuadre» se actualizó conservando su horario. No se publican respuestas de relleno ni avisos duplicados cuando no hay comentarios @nube nuevos. La auditoría externa publicada en claude/audit-etapa1 se registra por SHA y conserva sus condiciones; este canal no significa que Nube la haya ejecutado.
