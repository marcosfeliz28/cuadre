# Protocolo de pruebas físicas — Etapa 1

La ejecución Android vigente de este protocolo está **PENDIENTE de un nuevo candidato** que contenga M1/M2. Antes de iniciar PF-01–PF-24 deben registrarse aquí su build EAS, commit fuente, URL y SHA-256. El plan iPhone/TestFlight se registra por separado más abajo y permanece pendiente.

## Antecedente histórico — no usar para aprobar la versión actual

El artefacto siguiente corresponde a `4bbb616`/`839e2b3`, no contiene M1/M2 y queda conservado únicamente para trazabilidad:

- Build EAS: `39dec9ea-2021-4b86-865a-6c2043d858d1`.
- Código aprobado: `839e2b33592507350155b6d23be6b451170d1de2`.
- Commit fuente del build declarado por PC: `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`.
- SHA-256 del APK descargado en PC: `69D81045B423F65C3FD2ACFB4D779FA083E2823EE8A39E833E829E4FE966A585`.
- Enlace: `https://expo.dev/artifacts/eas/4MOlyvcSWac0U6CmqAkSt9FLbS5i-sGE5OxnO0qLuFE.apk`.

No ejecutar ni completar resultados del protocolo vigente con ese APK histórico. Cuando exista el nuevo candidato, usar exactamente ese artefacto identificado, no otro APK ni Expo Go como sustituto. Un control separado con otro artefacto debe identificarse expresamente y no valida por sí mismo al candidato vigente. Usar únicamente datos sintéticos y no incluir descripciones financieras reales en capturas. Los datos EAS y SHA históricos proceden de PC; Nube no los verificó por descarga (HTTP 403), según la revisión vigente.

## Identidad de la ejecución

Completar antes de probar:

| Campo | Valor |
|---|---|
| ID de ejecución y fecha/hora con zona | PENDIENTE |
| Plataforma y versión instalada de Cuadre | PENDIENTE |
| Build, commit fuente, perfil y distribución efectivos | PENDIENTE: adjuntar evidencia publicada de PC/EAS |
| Archivo y SHA-256 medido del instalador utilizado | PENDIENTE |
| Datos sintéticos y totales antes de empezar, por libro/mes/moneda | PENDIENTE |
| Persona que prueba | Marcos |
| Marca y modelo del teléfono | PENDIENTE |
| Versión de Android | PENDIENTE |
| Biometría configurada | PENDIENTE: sí/no |
| Instalación nueva o actualización; versión/esquema anteriores | PENDIENTE |

Para cada caso registrar por separado plataforma, artefacto y ejecución, y escribir `PASA`, `FALLA` o `BLOQUEADO`; dejar `PENDIENTE` si no se intentó. Anotar pasos efectivamente realizados, valores observados y referencia a evidencia incluso cuando pasa. Si falla, anotar el paso exacto, texto visible y captura sin datos privados. `BLOQUEADO` identifica la condición o medio de prueba que falta; nunca equivale a `PASA`.

Conservar un registro por ejecución/instalación, sin sobrescribir resultados anteriores. Los casos que contienen varias variantes requieren resultado por variante: no resumir un fallo parcial como un único `PASA`. PC prepara los datos sintéticos y documenta los controles técnicos; Marcos instala, autentica y prueba en los teléfonos. Nube revisa documentación, no ejecuta estas pruebas.

## Casos obligatorios

| ID | Pasos | Resultado esperado | Resultado real | Evidencia/nota |
|---|---|---|---|---|
| PF-01 | Instalar el APK y abrir Cuadre. | La app abre sin error bloqueante y se registra su versión. La apertura visual no acredita por sí sola el cifrado del archivo, la clave incorrecta ni la ausencia de fallback: completar PF-20/PF-21. | PENDIENTE | PENDIENTE |
| PF-02 | En Personal, crear un gasto de RD$100 con descripción `Prueba DOP`. | Aparece en Personal y los totales cambian exactamente RD$100. | PENDIENTE | PENDIENTE |
| PF-03 | En Personal, crear un gasto de US$10 con tasa 60 y descripción `Prueba USD`. | Conserva US$10 y muestra equivalente RD$600. | PENDIENTE | PENDIENTE |
| PF-04 | Editar solo la descripción y después la categoría del movimiento de PF-03. | Monto, moneda, tasa y equivalente RD$600 no cambian. | PENDIENTE | PENDIENTE |
| PF-05 | Cambiar a Negocio y crear allí un gasto de RD$25. Volver a Personal. | Negocio no muestra movimientos de Personal; Personal no muestra el de Negocio; nunca se suman ambos libros. | PENDIENTE | PENDIENTE |
| PF-06 | Intentar guardar por separado `-100`, `abc200`, un formato de monto inválido, `2026-02-30` y `0000-01-01`. Capturar el total antes y después de cada intento. | Cada entrada muestra error sin crear ni alterar movimientos o totales. | PENDIENTE | PENDIENTE |
| PF-07 | Eliminar el gasto de PF-02 y usar Deshacer. | Desaparece y luego reaparece; los totales vuelven exactamente al valor previo. | PENDIENTE | PENDIENTE |
| PF-08 | Cerrar Cuadre por completo y volver a abrirlo. | Los movimientos y categorías guardados y sus totales persisten sin duplicados; al volver a seleccionar el mismo libro/mes se obtiene la misma lectura. No se exige recordar la selección de interfaz si ese comportamiento no está definido. | PENDIENTE | PENDIENTE |
| PF-09 | Activar modo avión; crear y editar un movimiento sintético. Cerrar y reabrir aún sin red. | Crear, editar, leer y calcular funcionan sin conexión. | PENDIENTE | PENDIENTE |
| PF-10 | Activar el bloqueo en Ajustes. Enviar la app al fondo y regresar; cancelar una autenticación y luego autenticar correctamente. | Al cancelar no se ve contenido financiero; al autenticar se recupera el acceso. | PENDIENTE | PENDIENTE |
| PF-11 | Cerrar y abrir con el bloqueo activo. | La navegación financiera no aparece antes de completar la autenticación. | PENDIENTE | PENDIENTE |
| PF-12 | Poner el tamaño de texto del sistema en grande y recorrer inicio, formulario, categorías y ajustes. | Contenido esencial legible, sin botones inaccesibles ni texto crítico cortado. | PENDIENTE | PENDIENTE |
| PF-13 | Probar modo claro y modo oscuro del sistema en las mismas pantallas. | Texto, fondos, controles y gráfico permanecen visibles y utilizables. | PENDIENTE | PENDIENTE |

## Cobertura adicional obligatoria de Etapa 1

Registrar la base previa y las diferencias esperadas en cada caso para evitar que datos de PF-02/PF-09 alteren la comprobación aritmética. No añadir pantallas de importación, OCR, respaldo funcional o recurrentes de etapas futuras para ejecutar este protocolo.

| ID | Pasos | Resultado esperado | Resultado real | Evidencia/nota |
|---|---|---|---|---|
| PF-14 | En un libro/mes controlado, crear ingresos RD$1,000 y US$20 a tasa 60; crear gastos RD$100 y US$10 a tasa 60. Recorrer ingresos, gastos, categorías fijas/variables, gráfico y balance. Comparar diferencias frente a la base registrada. | Ingresos adicionales RD$1,000 y US$20 (DOP base RD$2,200); gastos adicionales RD$100 y US$10 (DOP base RD$700); balance adicional RD$900 y US$10, consolidado RD$1,500. Cada categoría/gráfico y flujo refleja solo su libro/mes. | PENDIENTE | PENDIENTE |
| PF-15 | Crear un reembolso de gasto RD$30 y otro de ingreso RD$50 con la casilla de reembolso; editar, eliminar y deshacer cada uno. Registrar diferencias frente al total anterior. Además crear US$0.01 a tasa 60.5. | El primero resta RD$30 a gastos y aumenta RD$30 el balance; el segundo resta RD$50 a ingresos y disminuye RD$50 el balance. Importes guardados no negativos; editar/deshacer conserva signo semántico y totales. US$0.01 equivale a RD$0.61 por redondeo mitad hacia arriba. | PENDIENTE | PENDIENTE |
| PF-16 | En USD probar tasa 0, negativa, texto mezclado, más de seis decimales y una tasa superior al máximo vigente documentado por PC. Probar tasa histórica 60.123456 con US$10; editar solo descripción/categoría y repetir PF-04. Probar fecha válida bisiesta y mes contable distinto. | Las entradas inválidas o fuera del tope no guardan ni cambian totales. La tasa histórica conserva sus seis decimales y el equivalente RD$601.23. La fecha válida se conserva y aparece exclusivamente en su mes; las inválidas siguen rechazadas. Registrar el límite probado y sus resultados. | PENDIENTE | PENDIENTE |
| PF-17 | Crear una categoría sintética, usarla en un movimiento, archivarla y restaurarla en Ajustes. Repetir en el otro libro y verificar los históricos. | La categoría se mantiene en su libro/flujo; archivar no pierde ni oculta el historial financiero y evita ofrecerla para nuevas altas según el flujo previsto. Restaurar permite volver a usarla sin duplicar categorías o dinero. | PENDIENTE | PENDIENTE |
| PF-18 | Preparar movimientos distintos en ambos libros y dos meses. Cambiar rápidamente libro/mes durante lectura o guardado; enviar al fondo/bloquear y volver mientras hay una operación pendiente. Reabrir y repetir. | La selección final muestra exclusivamente su libro/mes; no reaparecen datos obsoletos, no hay escritura duplicada ni movimiento en un libro inesperado, la carga termina y el bloqueo no expone información. | PENDIENTE | PENDIENTE |

## Controles físicos con preparación técnica de PC

PF-19 a PF-24 ya están exigidos por la revisión vigente. No se inventan interruptores de depuración ni se pide a Marcos extraer claves o manipular datos reales. PC debe publicar un método reproducible, datos sintéticos y evidencia del entorno/artefacto utilizado antes de cada control; si el candidato no permite realizarlo con el medio disponible, marcar `BLOQUEADO` y conservarlo pendiente. Un mock de Node no sustituye el resultado nativo y un artefacto instrumentado separado no se atribuye al APK candidato.

Evidencia estática parcial histórica publicada por PC: [inspección nativa del APK anterior](../etapa-1-apk-39dec9ea/INSPECCION_NATIVA_PC.md). Los tamaños, hashes por ABI y nombres SQLCipher encontrados son resultados de PC; Nube revisó únicamente su atribución y alcance documental, sin verificar de nuevo los bytes. No acredita el nuevo candidato, cifrado, carga efectiva de bibliotecas, clave errónea ni SecureStore; PF-20/PF-21 conservan `PENDIENTE` hasta sus comprobaciones físicas. Una comprobación de emulador se registra por separado y no sustituye esas pruebas.

| ID | Pasos | Resultado esperado | Resultado real | Evidencia/nota |
|---|---|---|---|---|
| PF-19 | En instalación aislada, probar instalación limpia y actualización desde versiones/esquemas anteriores identificados hasta v7. PC prepara la pareja recurrente legada sintética activa+borrada y registra todas sus filas/campos antes y después. Editar las filas permitidas y probar reserva/restauración conflictiva mediante el medio nativo documentado. | La actualización conserva exactamente filas, importes, tasas, vínculos y tombstones. v7 permite la edición propia prevista y rechaza duplicados, cambio a reserva ocupada y restauración conflictiva sin perder historial. No requiere pantalla de recurrentes de Etapa 2. | PENDIENTE | PENDIENTE |
| PF-20 | En copia sintética aislada y con método de PC, comprobar motor SQLCipher real: abrir con clave correcta; probar clave incorrecta, clave ausente y motor sin cifrado. Intentar leer la copia de la base cifrada con SQLite estándar. | Solo el motor y la clave correctos permiten operar. Los errores muestran estado bloqueante; no se crea almacenamiento alternativo ni se altera el historial. SQLite estándar no puede leer las tablas financieras de la copia cifrada. La presencia de una .so o PF-01 no sustituye estos resultados. | PENDIENTE | PENDIENTE |
| PF-21 | PC provoca de forma controlada fallo al leer el estado de bloqueo en SecureStore y fallo al leer/escribir la clave local; incluir la base existente con clave ausente. Intentar entrar, guardar, reintentar y volver del fondo. | No se monta contenido financiero ante estado seguro desconocido; no hay acceso, guardado en memoria ni reemplazo silencioso de la clave/historial. Al recuperar el almacén, si la clave original sigue disponible, se reabren los datos intactos; sin ella se conserva la base y permanece el bloqueo. No publicar claves ni datos reales. | PENDIENTE | PENDIENTE |
| PF-22 | Con bloqueo activo, probar biometría disponible, ausencia de biometría inscrita, código del dispositivo disponible y ausencia de autenticación segura. Cancelar/fallar y autenticar correctamente cuando proceda. Revisar también la vista de aplicaciones recientes. | La alternativa al código funciona solo cuando el sistema lo permite; cancelación/fallo o falta de autenticación segura no abre contenido. La privacidad del selector de aplicaciones se comprueba y registra aparte: aprobar autenticación no la da por probada. | PENDIENTE | PENDIENTE |
| PF-23 | Registrar el plan y entorno efectivo. En el preview candidato comprobar lectura/escritura de ambos libros. En un control identificado sin bypass, preparar historial de Negocio y probar estados controlados FREE/PRO y transición a FREE (sin compras reales ni integrar Etapa 7), incluida edición, borrado y deshacer; reconfirmar lectura/exportación de datos existentes por los medios disponibles de Etapa 1. | Preview interno permite las escrituras previstas. Sin bypass, FREE conserva historial y bloquea escrituras Pro; PRO las permite. El permiso de escritura no oculta datos existentes. No asumir que preview prueba producción ni implementar ahora exportación u otras funciones futuras: dejar sus comprobaciones de integración pendientes en su etapa. | PENDIENTE | PENDIENTE |
| PF-24 | En entorno aislado, documentar comportamiento frente a respaldo/restauración del sistema, reinstalación y cambio de dispositivo. En Android comprobar la exclusión prevista de Auto Backup; en iPhone comprobar las limitaciones THIS_DEVICE_ONLY al estar disponible su build. PC identifica qué datos y clave se conservan o no. | Si existe una base restaurada sin su clave, se bloquea sin alterarla ni reemplazarla silenciosamente por datos vacíos. Una instalación realmente nueva sin base anterior puede inicializar datos nuevos; documentar la diferencia y la pérdida prevista al desinstalar. No se promete portabilidad del almacén seguro ni se confunde este control con el respaldo funcional de una etapa futura. | PENDIENTE | PENDIENTE |

## Registro separado de iPhone/TestFlight

**PENDIENTE: no existe en este protocolo una ejecución iOS ni un build iOS acreditado.** Cuando haya cuenta, firma y build autorizados, completar una identidad distinta; el id/SHA del APK Android no identifican una app iPhone.

| Campo | Valor |
|---|---|
| Persona, ID de ejecución, fecha/hora y zona | PENDIENTE |
| Modelo físico de iPhone y versión iOS | PENDIENTE |
| Versión/build de TestFlight, id EAS y commit fuente | PENDIENTE |
| Perfil/plan efectivo y evidencia de instalación | PENDIENTE |
| Tipo de instalación, datos sintéticos y totales de partida | PENDIENTE |
| Biometría inscrita y código del dispositivo | PENDIENTE |

Crear un registro separado de resultados PF-01 a PF-24 para iPhone con las equivalencias de plataforma (instalación TestFlight, Face ID/Touch ID/código, almacenamiento seguro de iOS y respaldo del sistema). Cada caso conserva su requisito y resultado esperado; las variantes propias de la otra plataforma se justifican de forma explícita sin eliminar el control equivalente. Una limitación de cuenta, firma, dispositivo o método se registra como `BLOQUEADO`, sin convertirla en prueba superada.

## Criterio de cierre

Este archivo define **cobertura documental**, no acredita resultados físicos. Completar una tabla con cualquier texto no basta: cada caso y variante aplicables debe tener `PASA`, resultado observado y evidencia ligada a su dispositivo/artefacto. `FALLA`, `BLOQUEADO` o `PENDIENTE` impiden declarar ese control completado; un resultado parcial se conserva como tal.

PF-01 a PF-18 cubren el recorrido manual; PF-19 a PF-24 requieren además sus controles técnicos y entornos identificados. Conservar separados Android, iPhone y los controles de permisos/diagnóstico hechos con otro artefacto. No declarar Etapa 1 probada físicamente solo por pasar PF-01 a PF-13 o solo Android. Cualquier fallo debe registrarse como hallazgo reproducible antes de corregir producto.

Cerrar la Etapa 1 requiere, además, la aprobación técnica vigente, evidencia del candidato con su alcance verificado, pruebas físicas Android/iPhone/TestFlight y la auditoría externa final de Claude exigida por SISTEMA y GUIA. Nube no hace esa auditoría ni autoriza avanzar por aprobar este documento.

## Revisión documental independiente

ChatGPT Nube, 15 de octubre de 2026. Commit consultado: `9884ef2f7ea09fdce163ba482f98eadac8403fc1`.

**Aprobar la cobertura documental con las correcciones incorporadas en este archivo.** El protocolo inicial omitía controles ya pendientes en la revisión vigente; esta edición los hace trazables y conserva todos los resultados en `PENDIENTE`. No afirma defectos nuevos de la app ni ejecución de pruebas, no renueva la aprobación técnica de producto y no modifica ramas Claude.

Fuentes fijadas en el commit consultado:

| Documento | Blob SHA consultado |
|---|---|
| Protocolo original | `3b2e04d1cebee480eed0489f0533eb82460f7bd0` |
| Informe y referencia al protocolo | `3466508eeb72c4892f83d0aa696860fcadc17658` |
| AGENTS.md | `cb9ed54766affac6dec78718d02150114a372af3` |
| docs/GUIA.md | `0cbddc2b04ce82fc5cf36fc27afde1ee6b5afdce` |
| docs/SISTEMA.md | `e4125c9e3776a33a395160b63ba0404300e71c68` |
| docs/DECISIONES_V3_2.md | `0240977cb42df54b5b69530fbb0e5af5b56bbad0` |
| REVISION_ETAPA_1 vigente | `6bb264d75615e3bcf13ffffe9e877dec696a698c` |

Trazabilidad de cobertura:

| Requisito de las fuentes | Casos o registro |
|---|---|
| Dinero, tasa histórica, reembolsos, categorías y balances (GUIA Etapa 1; revisión §7) | PF-02/03/04/06/07/14/15/16/17 |
| Libros/meses, refrescos y retorno del bloqueo (AGENTS 4; revisión §7) | PF-05/08/09/18 |
| Persistencia y migración sin pérdida de legado (AGENTS 3/6; revisión §7) | PF-08/09/19 |
| SQLCipher, custodia de clave y fail-closed (v3.2 2; revisión §7) | PF-01/20/21/24 |
| FREE/PRO conserva historial; bypass separado (AGENTS 7; revisión §7) | PF-23 |
| Autenticación y privacidad del selector (revisión §7) | PF-10/11/18/21/22 |
| Letra grande, modo oscuro y ambas plataformas (SISTEMA; GUIA §5; revisión §7) | PF-12/13 y registro iPhone |
| Auditoría externa y puertas de etapa (SISTEMA; GUIA; revisión vigente) | Criterio de cierre; pendientes separados |

Solo se corrigen este protocolo y su referencia en el informe. No se ejecutaron pruebas físicas, automatizadas, builds ni consultas EAS en esta revisión documental.
