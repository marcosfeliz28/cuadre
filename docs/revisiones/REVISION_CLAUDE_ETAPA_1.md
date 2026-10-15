# Revisión de la auditoría de Claude — Etapa 1

## Alcance y procedencia

- Fuente tratada como código externo no confiable: `origin/claude/integration-v2`.
- Commit revisado: `29ce288d612c5b87ea76f8b780be68a61c090d6a`.
- Documento leído: `docs/AUDITORIA_ETAPA_1.md` de esa rama.
- No se fusionó `claude/integration-v2` ni ninguno de los módulos de etapas 2–5.
- Las pruebas propuestas por Claude se contrastaron con el código actual; se escribieron pruebas locales equivalentes donde correspondía.

## Hallazgos aceptados y corregidos

1. Clave local perdida: una clave recién generada ya no se persiste antes de validar que abre la base. Una base existente con clave ausente queda intacta, produce error explícito y la promesa de apertura puede reintentarse.
2. Bloqueo sin biometría inscrita: se eliminó el requisito previo de hardware/biometría. `authenticateAsync` usa `disableDeviceFallback: false`; el código nativo de Expo 57 incluye `DEVICE_CREDENTIAL` en Android y la política de autenticación del propietario en iOS.
3. Carrera de lecturas: `AppDataContext` descarta respuestas anteriores mediante un contador de secuencia y ejecuta el sembrado inicial una sola vez por montaje.
4. Repositorios: la validación y el upsert son una transacción exclusiva; un movimiento no puede cambiar de libro; archivo y borrado se acotan por `ledger_id`; se permite editar conservando una categoría ya archivada, pero no asignarla a un movimiento nuevo.
5. Recurrentes: la migración v4 conserva la unicidad aunque el movimiento esté borrado y valida `recurring_month`.
6. Excepciones de interfaz: eliminación, deshacer y archivo muestran errores controlados en lugar de promesas rechazadas sin manejar.
7. Tasa fuera de rango: el máximo admitido es 1,000 DOP/USD tanto al parsear como al convertir; `5850` se rechaza.
8. Publicación: se declaró `usesNonExemptEncryption: false` para el cifrado estándar y el desbloqueo PRO queda limitado a `__DEV__`.

## Pruebas añadidas

- Apertura con clave ausente o inválida, no sobrescritura y reintento.
- Repositorio transaccional, categoría archivada e aislamiento entre libros.
- Unicidad y formato de mes recurrente.
- Límite superior de tasa y conversión directa.

Resultado local posterior: 6 suites, 81 pruebas, TypeScript sin errores y Expo Doctor 21/21.

## Hallazgos no convertidos en cambios de Etapa 1

- El identificador `com.marcosfeliz.cuadre` continúa provisional hasta que Marcos decida el publicador de tienda.
- La exclusión/restauración de respaldo iOS y el comportamiento real de SQLCipher/SecureStore requieren un dispositivo y siguen en la lista manual.
- Sugerencia automática de tasa, límites de longitud, mejoras del gráfico ante reembolsos netos y limpieza de dependencias web son mejoras no bloqueantes; no justifican cambiar el modelo compartido ni ampliar esta corrección.
- La prueba `tests/money-strict.test.ts` de Claude no se copió literalmente: sus casos relevantes quedaron cubiertos por `tests/money.test.ts` y las pruebas existentes.

## Dictamen

La auditoría fue útil y sus hallazgos de seguridad/consistencia se aceptaron. Los módulos de Claude permanecen fuera de `master` hasta la revisión individual de la etapa correspondiente.
