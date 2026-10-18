# REVISIÓN INDEPENDIENTE — Etapa 1, cierre documental DOC-ARTEFACTO

Fecha: 18 de octubre de 2026. Revisor: ChatGPT Nube.

## Identidad y alcance

- Rama predeterminada resuelta por GitHub: **master**.
- **Commit documental consultado: `215a937f2c170815167c4310e562a695a3625eac`. Padre/base exacta: `8a8db7d7d54487295e7da9b95e28a329019a9a05`.**
- **Informe: `docs/informes/INFORME_ETAPA_1.md`, blob `529a499157b4e00fd293a93914f766f9c883498d`**, anterior `a8683ca5af791409eb56bc1458e610ed12f8c383`.
- Protocolo consultado: `docs/revisiones/evidencias/etapa-1-pruebas-fisicas/PROTOCOLO.md`, blob `280574f5ce1a1d8a19e62f8f470bf378909005c6`, anterior `ebebd5daad8ba32dc95057ab8ab63fb5696ff0c6`.
- Solicitud de Marcos y [comentario 6252635761](https://github.com/marcosfeliz28/cuadre/issues/2#issuecomment-6252635761), versión `2026-10-18T17:01:42Z`.
- [Revisión anterior íntegra](https://github.com/marcosfeliz28/cuadre/blob/146c894d9f08bf7447e74d7f80923d521640faca/docs/revisiones/REVISION_ETAPA_1.md): conserva la evaluación de ca9f239/6fc44ef, sus comprobaciones y antecedentes. Esta revisión actualiza el estado documental; no reabre ni sustituye sus pruebas por ejecuciones nuevas.
- AGENTS, GUIA, SISTEMA y DECISIONES_V3_2 se consultaron en este commit y conservan sus blobs anteriores: `e0bfc708d42164db1c0fdbab65f2b87c96a8d75b`, `0cbddc2b04ce82fc5cf36fc27afde1ee6b5afdce`, `e4125c9e3776a33a395160b63ba0404300e71c68`, `0240977cb42df54b5b69530fbb0e5af5b56bbad0`.

## 1. Veredicto

**APROBAR la corrección documental exacta de 215a937. DOC-ARTEFACTO CERRADO.** No se identifican nuevos hallazgos CRÍTICOS, ALTOS o MEDIOS en este cambio documental.

La entrega técnica de producto conserva **APROBAR CON CAMBIOS**, con **CHECK-DOCTOR MEDIO abierto** y las demás condiciones de la revisión anterior. **Etapa 1 sigue ABIERTA:** candidato vigente, pruebas físicas Android/iPhone/TestFlight y auditoría externa final aplicable pendientes. Esta aprobación documental no autoriza cambios de producto, dependencias, Claude, compilaciones, publicaciones o avance de etapa.

## 2. Comprobación del cierre

[Diff completo](evidencias/etapa-1-215a937/DIFF_COMPLETO.patch): **dos documentos, +17/-11**. Se leyeron ambos textos nuevos y se reconstruyeron los parches sobre sus extremos completos; el resultado coincide exactamente con los blobs nuevos. Los árboles completos confirman que no cambió ningún otro archivo frente al padre.

| Requisito de DOC-ARTEFACTO | Evidencia en 215a937 |
|---|---|
| Retirar el APK antiguo como candidato definitivo | Informe:155 lo conserva solo como histórico; :187–188 deja el nuevo candidato PENDIENTE y prohíbe usar 39dec9ea para aprobar M1/M2. |
| Protocolo vinculado al candidato correcto | Protocolo:3 exige build EAS, commit fuente, URL y SHA-256 del futuro candidato; :5–15 separa el antecedente y prohíbe completar el protocolo vigente con él. |
| Inspección nativa anterior no valida el candidato nuevo | Protocolo:72 la identifica como histórica y mantiene SQLCipher/SecureStore y PF-20/PF-21 pendientes. |
| Exportaciones Metro anteriores no acreditan M1/M2 | Informe:133–143 las marca históricas, atribuidas por PC a 839e2b3, sin repetición sobre ca9f239. Es precisión de alcance publicada por PC; Nube no volvió a ejecutar ni acreditó una nueva ejecución de esos exports. |
| Preservar pruebas y antecedentes sin inventar resultados | Las 24 filas PF-01–PF-24 son idénticas a las anteriores y mantienen resultado y evidencia PENDIENTE. Se conservan identidad y datos del APK histórico. |

La contradicción entre «reemplazado» y «definitivo» queda eliminada en el informe y en las instrucciones principales del protocolo. No se convierte el cambio de documentación en entrega de un nuevo binario ni en prueba física superada.

## 3. Evidencia y controles conservados

[COMPROBACION_DOCUMENTAL.json](evidencias/etapa-1-215a937/COMPROBACION_DOCUMENTAL.json) registra commits/blobs, parches reconstruidos, identidad de árboles, 24 casos pendientes y bases de ramas. Son comprobaciones documentales de esta revisión, no pruebas de ejecución de la app.

Todos los blobs fuera de docs/ son idénticos a `ca9f239adcd75d9c50f9b409778b9902d8ce9590`, incluidas pruebas, dinero, formulario, persistencia, migraciones, libros, seguridad, configuración, package/lockfile y licencia. Se preservan los resultados y límites de la revisión anterior:

- **M1M2-E1 y E2 siguen cerrados.** Las [salidas PC](../informes/evidencias/etapa-1-ca9f239/SALIDAS.md), blob `1a48394af9dc6c742d5d3735201e4e6b851f9dac`, siguen vinculadas a ca9f239: 68/68 dirigidas, 111/111 completas y TypeScript exit 0. No se trasladan a un producto modificado, porque el producto es idéntico.
- La regresión US$10/tasa 60 y los controles de inválidos/calendario, estado seguro SecureStore, motor SQLCipher y separación de libros conservan su revisión previa. El cambio documental no demuestra que hayan sido ejecutados en dispositivos.
- **CHECK-DOCTOR — MEDIO, abierto:** misma salida PC 20/21, exit 1; expo 57.0.29 frente a ~57.0.30 y expo-router 57.0.27 frente a ~57.0.28. No se declara verde ni se exceptúa la puerta.
- M3/B2/B3 conservan su alcance y comprobaciones pendientes. No se atribuyen correcciones ni defectos físicos nuevos a estos documentos.
- El protocolo mantiene SQLCipher, clave/estado SecureStore, migración y conservación de historial, permisos FREE/PRO, respaldo del sistema y privacidad física como controles por artefacto. La política v3.2 y las puertas de tiendas siguen vigentes.
- **No se ejecutaron Jest, TypeScript, Doctor, exports, builds, descargas o pruebas físicas en esta comprobación documental.** No se requiere repetir la suite solo por estas aclaraciones de texto.

Ramas: 11 en página 1, página 2 vacía; 10 claude/*. GitHub confirma nuevamente sus merge-base contra 215a937: las diez parejas head/base coinciden con el seguimiento persistente. Se preservan todos los veredictos y límites anteriores; no se generan revisiones duplicadas ni una aprobación nueva de código Claude. La auditoría documental 42b34bf corresponde al producto a381748, sin extensión automática a ca9f239 o al cierre final.

## 4. Instrucciones y pruebas pendientes

1. Conservar cerrados DOC-ARTEFACTO y M1M2-E1/E2 para las versiones identificadas. No usar el APK 39dec9ea como candidato actual.
2. Mantener CHECK-DOCTOR y el tratamiento separado de dependencias dentro de las autorizaciones de Marcos; esta revisión no permite actualizar ni excluir paquetes.
3. Cuando proceda con autorización, identificar el candidato vigente y crear el registro de ejecución correspondiente sin borrar antecedentes. No rellenar resultados pendientes ni atribuir al APK anterior cambios que no contiene.
4. Completar las demás condiciones técnicas, físicas y de auditoría sobre la versión final; no avanzar de etapa.

No hace falta una decisión nueva de Marcos para aprobar este ajuste documental. Autenticaciones y decisiones de publicador/identificador siguen bajo su responsabilidad cuando correspondan.

**Pruebas manuales en iPhone y Android, todavía pendientes:** PF-01–PF-24 sobre artefactos vigentes identificados. Incluir importes ambiguos y corrección sin escritura indebida, US$10/tasa 60 al editar sin pérdida, tasas históricas, entradas negativas/inválidas, calendario, reembolsos, libros/meses, persistencia y modo avión, bloqueo/biometría/cancelación, letra grande y modo oscuro; PC prepara los controles nativos de SQLCipher, SecureStore, migraciones y permisos. El registro TestFlight sigue separado. Nube no realiza estas pruebas ni la auditoría externa de Claude.

## 5. Buzón y preservación

Se responde al comentario 6252635761 después de verificar esta publicación, con SHA completo y enlace inmutable. Se conserva el marcador por id/updated_at y se registra como atendido solo tras comprobar la respuesta publicada. Se modifica únicamente documentación de revisión en master; sin producto, dependencias, licencia, cambios en ramas Claude, fusiones ni control de sesiones ajenas.
