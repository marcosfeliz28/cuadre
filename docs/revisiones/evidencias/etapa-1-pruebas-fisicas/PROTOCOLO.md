# Protocolo de pruebas físicas — Etapa 1

Este protocolo corresponde exclusivamente al APK candidato de Etapa 1:

- Build EAS: `39dec9ea-2021-4b86-865a-6c2043d858d1`.
- Código aprobado: `839e2b33592507350155b6d23be6b451170d1de2`.
- Commit fuente del build: `4bbb616c1c9dd2d5c97c53a0a68ed6fac1c042ba`.
- SHA-256 del APK descargado en PC: `69D81045B423F65C3FD2ACFB4D779FA083E2823EE8A39E833E829E4FE966A585`.
- Enlace: `https://expo.dev/artifacts/eas/4MOlyvcSWac0U6CmqAkSt9FLbS5i-sGE5OxnO0qLuFE.apk`.

No usar Expo Go ni otro APK. Usar únicamente datos sintéticos y no incluir descripciones financieras reales en capturas.

## Identidad de la ejecución

Completar antes de probar:

| Campo | Valor |
|---|---|
| Fecha y hora | PENDIENTE |
| Persona que prueba | Marcos |
| Marca y modelo del teléfono | PENDIENTE |
| Versión de Android | PENDIENTE |
| Biometría configurada | PENDIENTE: sí/no |
| Instalación nueva o actualización | PENDIENTE |

Para cada caso escribir `PASA` o `FALLA`. Si falla, anotar el paso exacto, texto visible y adjuntar una captura sin datos privados.

## Casos obligatorios

| ID | Pasos | Resultado esperado | Resultado real | Evidencia/nota |
|---|---|---|---|---|
| PF-01 | Instalar el APK y abrir Cuadre. | La app abre sin error bloqueante. Esto confirma que el build nativo expone SQLCipher a la comprobación `cipher_version`; no aparece fallback silencioso. | PENDIENTE | PENDIENTE |
| PF-02 | En Personal, crear un gasto de RD$100 con descripción `Prueba DOP`. | Aparece en Personal y los totales cambian exactamente RD$100. | PENDIENTE | PENDIENTE |
| PF-03 | En Personal, crear un gasto de US$10 con tasa 60 y descripción `Prueba USD`. | Conserva US$10 y muestra equivalente RD$600. | PENDIENTE | PENDIENTE |
| PF-04 | Editar solo la descripción y después la categoría del movimiento de PF-03. | Monto, moneda, tasa y equivalente RD$600 no cambian. | PENDIENTE | PENDIENTE |
| PF-05 | Cambiar a Negocio y crear allí un gasto de RD$25. Volver a Personal. | Negocio no muestra movimientos de Personal; Personal no muestra el de Negocio; nunca se suman ambos libros. | PENDIENTE | PENDIENTE |
| PF-06 | Intentar guardar `-100`, `abc200` y una fecha imposible. | Cada entrada muestra error y no crea un movimiento. | PENDIENTE | PENDIENTE |
| PF-07 | Eliminar el gasto de PF-02 y usar Deshacer. | Desaparece y luego reaparece; los totales vuelven exactamente al valor previo. | PENDIENTE | PENDIENTE |
| PF-08 | Cerrar Cuadre por completo y volver a abrirlo. | Los movimientos, categorías, libro y totales persisten sin duplicados. | PENDIENTE | PENDIENTE |
| PF-09 | Activar modo avión; crear y editar un movimiento sintético. Cerrar y reabrir aún sin red. | Crear, editar, leer y calcular funcionan sin conexión. | PENDIENTE | PENDIENTE |
| PF-10 | Activar el bloqueo en Ajustes. Enviar la app al fondo y regresar; cancelar una autenticación y luego autenticar correctamente. | Al cancelar no se ve contenido financiero; al autenticar se recupera el acceso. | PENDIENTE | PENDIENTE |
| PF-11 | Cerrar y abrir con el bloqueo activo. | La navegación financiera no aparece antes de completar la autenticación. | PENDIENTE | PENDIENTE |
| PF-12 | Poner el tamaño de texto del sistema en grande y recorrer inicio, formulario, categorías y ajustes. | Contenido esencial legible, sin botones inaccesibles ni texto crítico cortado. | PENDIENTE | PENDIENTE |
| PF-13 | Probar modo claro y modo oscuro del sistema en las mismas pantallas. | Texto, fondos, controles y gráfico permanecen visibles y utilizables. | PENDIENTE | PENDIENTE |

## Criterio de cierre

Etapa 1 no se considera probada físicamente hasta que PF-01 a PF-13 tengan resultado real. Cualquier `FALLA` debe convertirse en un hallazgo reproducible antes de corregir código. Las pruebas de iPhone/TestFlight se registrarán por separado cuando exista cuenta Apple Developer, firma y build iOS autorizados.

