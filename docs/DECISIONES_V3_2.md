# Decisiones v3.2 — correcciones obligatorias

Este documento complementa `GUIA.md` y prevalece ante contradicciones.

1. La primera versión controla movimientos por libro y categoría; cuentas bancarias, tarjetas, efectivo y transferencias quedan fuera hasta una decisión de producto posterior.
2. SQLite se cifra con SQLCipher. La clave aleatoria se guarda en el almacén seguro del sistema. No existe fallback en memoria.
3. Se agrega `ImportRow` para conservar huellas y detectar duplicados aunque un lote se registre de forma consolidada.
4. Los presupuestos se expresan y comparan en moneda base DOP mediante `amountBaseMinor`.
5. La tasa USD/DOP es manual y editable en la Etapa 1; una fuente remota se decidirá después. La conversión usa enteros y redondeo mitad hacia arriba.
6. Una regla recurrente solo puede generar un movimiento por mes mediante una restricción única de base de datos. Para días inexistentes se usa el último día del mes.
7. ITBIS y propina se detectan como líneas editables; no se presuponen universales ni constituyen asesoría fiscal.
8. La IA en nube no forma parte del lanzamiento inicial. El backend se evalúa tras validar necesidad con usuarios.
9. El revisor recibe informe, hash de commit, diff, pruebas y archivos críticos; nunca aprueba solo por afirmaciones del informe.
10. `com.marcosfeliz.cuadre` es provisional hasta decidir si la cuenta de tiendas será personal o empresarial. Debe confirmarse antes del primer build firmado de tienda.

