# REVISIÓN INDEPENDIENTE — Etapa 1

## Versión y alcance

- Repositorio: `marcosfeliz28/cuadre`.
- Rama: `master`.
- Commit evaluado: `a3f27744f5a6c37bec5518004aee2502b01eac12`.
- Código inspeccionado inicialmente en `1f7536e0bd5a97c46aeb13ad7ec5788feee6c0a3`; la comparación hasta `a3f2774` confirma que únicamente cambiaron LICENSE y package.json.
- Fuente de verdad: AGENTS.md, GUIA.md, SISTEMA.md y DECISIONES_V3_2.md del repositorio.
- Informe de etapa: AUSENTE en esta versión. No existe un blob SHA de informe que identificar.
- Esta es una revisión parcial del código disponible. No supone que el constructor haya declarado terminada la etapa ni reemplaza la auditoría externa de Claude.

## 1. Veredicto

**Rechazar la aprobación de esta versión.** La Etapa 1 continúa en desarrollo y existe un fallo monetario crítico reproducido. Falta el informe con las evidencias necesarias para evaluar su cierre.

## 2. Hallazgos

### R1 — CRÍTICO — Editar un movimiento USD cambia la tasa por un factor de 10,000

**Archivos:** [TransactionModal.tsx, línea 38](https://github.com/marcosfeliz28/cuadre/blob/a3f27744f5a6c37bec5518004aee2502b01eac12/src/features/transactions/TransactionModal.tsx#L38), [money.ts, línea 54](https://github.com/marcosfeliz28/cuadre/blob/a3f27744f5a6c37bec5518004aee2502b01eac12/src/domain/money.ts#L54).

El formulario presenta la tasa existente mediante `.toFixed(4)`. Al guardar, `rateToMicros` reutiliza el parser de montos, que solo reconoce como decimales sufijos de una o dos cifras. Así, `60.0000` se interpreta como 600,000 en lugar de 60.

**Comprobación realizada:** ejecución en Node v24.19.0 de las funciones originales de money.ts, con datos sintéticos y reproduciendo el formato exacto del formulario:

```json
{
  "originalAmountMinor": 1000,
  "originalRateMicros": 60000000,
  "originalBaseMinor": 60000,
  "editField": "60.0000",
  "rateAfterEdit": 600000000000,
  "baseMinorAfterSavingWithoutChangingAmountOrRate": 600000000
}
```

Un movimiento de US$10 a tasa 60 pasa de RD$600 a RD$6,000,000 al guardarlo después de editar. No se instaló ni se ejecutó la interfaz en un teléfono; se verificó el recorrido de conversión usado por ella.

**Corrección requerida:** separar el parser de tasas del parser de dinero; validar su formato y precisión explícitamente; conservar exactamente la tasa histórica cuando solo cambia la descripción o categoría. Añadir una prueba que recorra el formato mostrado al editar y su posterior conversión, además de tasas con cuatro y seis decimales.

### R2 — ALTO — El parser transforma entradas inválidas en importes positivos

**Archivo:** [money.ts, línea 16](https://github.com/marcosfeliz28/cuadre/blob/a3f27744f5a6c37bec5518004aee2502b01eac12/src/domain/money.ts#L16).

El borrado indiscriminado de caracteres no numéricos convierte `-100` en 10,000 centavos y `abc200` en 20,000 centavos. Ambos resultados se reprodujeron ejecutando la función original. La entrada manual puede recibir texto pegado.

**Corrección requerida:** validar la cadena completa antes de normalizarla. Rechazar signos negativos en el formulario manual y formatos inválidos; los reembolsos se expresan con `isRefund`. Conservar los formatos admitidos por las pruebas sin adivinar montos ante agrupaciones o separadores inválidos. Añadir casos de rechazo que comprueben que no se guarda un movimiento.

### R3 — ALTO — Un error al leer el estado del bloqueo deja el contenido accesible

**Archivos:** [SecurityContext.tsx, línea 24](https://github.com/marcosfeliz28/cuadre/blob/a3f27744f5a6c37bec5518004aee2502b01eac12/src/context/SecurityContext.tsx#L24), [SecurityContext.tsx, línea 69](https://github.com/marcosfeliz28/cuadre/blob/a3f27744f5a6c37bec5518004aee2502b01eac12/src/context/SecurityContext.tsx#L69).

`getItemAsync(LOCK_KEY)` tiene `then` y `finally`, sin manejo del rechazo. Ante un error se termina la carga, mientras `locked` conserva su valor inicial falso. Además, los hijos se renderizan durante la lectura inicial. No existe una barrera que mantenga oculta la navegación hasta conocer el estado de seguridad.

**Comprobación:** análisis del flujo del código. No se ha simulado ese rechazo en React Native ni se afirma una prueba física.

**Corrección requerida:** mantener cerrada la navegación mientras se obtiene el estado del bloqueo; mostrar un error visible y conservar el cierre si la lectura falla. Comprobar carga inicial, fallo de SecureStore, autenticación cancelada y retorno desde segundo plano.

### R4 — ALTO — Falta la entrega verificable de la Etapa 1

**Evidencia:** el árbol completo del commit no contiene `docs/informes/INFORME_ETAPA_1.md`; la consulta directa devuelve 404. README indica que la etapa está en desarrollo.

Hay código de pruebas, incluidas pruebas de SQL en SQLite real mediante `node:sqlite`. Eso no demuestra que se hayan ejecutado ni que typecheck, Expo Doctor o los builds hayan pasado.

**Corrección requerida para cerrar la etapa:** el constructor debe entregar las diez secciones de SISTEMA.md con salidas reales, versiones de ejecución, commit de implementación, pruebas monetarias y de migraciones, pendientes y pasos instalables. No marcar pruebas físicas, builds o auditorías como terminados sin evidencia.

### R5 — MEDIO — Las fechas se validan solo por su forma

**Archivos:** [TransactionModal.tsx, línea 50](https://github.com/marcosfeliz28/cuadre/blob/a3f27744f5a6c37bec5518004aee2502b01eac12/src/features/transactions/TransactionModal.tsx#L50), `src/domain/aggregates.ts` y `src/data/migrations.ts`.

La expresión regular y el CHECK del esquema comprueban dígitos y separadores. Una fecha imposible, como `2026-02-30`, tiene la forma admitida y puede entrar en el mes de febrero.

**Corrección requerida:** validar el calendario en el dominio antes de persistir y al agregar datos. Cubrir años bisiestos, días fuera de rango y fechas contables independientes de la zona del teléfono.

### R6 — ALTO — No se verifica en ejecución la disponibilidad del cifrado

**Archivo:** [database.ts, línea 55](https://github.com/marcosfeliz28/cuadre/blob/a3f27744f5a6c37bec5518004aee2502b01eac12/src/data/database.ts#L55).

app.json solicita SQLCipher, pero el arranque se limita a ejecutar `PRAGMA key` antes de migrar. No comprueba que el motor cargado disponga de SQLCipher. La configuración de un build no acredita por sí sola el motor presente en todos los entornos en que pueda iniciarse el JavaScript.

**Estado de evidencia:** comprobado que falta esa verificación en el código; cifrado real de los builds aún no verificado. No se afirma que una base de usuario haya quedado sin cifrar.

**Corrección requerida:** verificar la capacidad de SQLCipher antes de usar o crear las tablas y bloquear con error visible si falta. Probar apertura con clave correcta, rechazo de clave incorrecta y rechazo de un motor sin cifrado. Mantener las pruebas del motor nativo separadas de las pruebas de SQL estándar en Node.

## 3. Instrucciones para Codex PC

1. Sincroniza `origin/master` conservando todos los cambios locales. Lee esta revisión y los documentos de la versión v3.2. No uses force-push ni sobrescribas archivos de otra sesión.
2. Corrige R1 primero y añade su prueba de regresión con US$10, tasa 60 y edición sin cambio monetario. El equivalente debe seguir siendo 60,000 centavos DOP.
3. Corrige R2, R3, R5 y R6; documenta qué se probó en Node, qué requiere integración nativa y qué sigue pendiente.
4. Ejecuta las pruebas, typecheck y Expo Doctor exigidos por AGENTS.md. Registra las salidas reales y los errores.
5. Entrega `docs/informes/INFORME_ETAPA_1.md` para resolver R4. Incluye el commit de implementación y actualiza el informe después de cada corrección.
6. Conserva la licencia propietaria ya publicada en `a3f2774`. No incluyas documentación de revisión en el commit separado de licencia.
7. Continúa únicamente con la Etapa 1 hasta su aprobación y las comprobaciones personales y externas aplicables.

## 4. Preguntas para Marcos

Ninguna decisión de producto es necesaria para corregir estos fallos. La identidad final del publicador, el acceso a cuentas de tienda, las pruebas físicas y la auditoría de Claude siguen pendientes cuando corresponda.

## 5. Pruebas manuales pendientes — iPhone y Android

- Crear US$10 a tasa 60; editar solo descripción y después categoría: conservar US$10, tasa 60 y RD$600.
- Pegar un monto negativo o texto inválido: mostrar error y no guardar.
- Guardar fechas válidas y rechazar fechas imposibles.
- Cerrar y reabrir en modo avión: conservar datos y balances separados por libro.
- Eliminar y deshacer: recuperar exactamente los totales previos.
- Verificar bloqueo al abrir y al volver desde segundo plano; cancelar no descubre contenido.
- Comprobar letra grande, modo oscuro y disponibilidad de historial de Negocio con plan FREE.
- Verificar SQLCipher en los builds nativos y completar la auditoría externa de Claude antes de avanzar según el sistema de trabajo.

## Evidencia adicional: licencia

Se verificó el commit `a3f27744f5a6c37bec5518004aee2502b01eac12`, mensaje `chore: licencia propietaria`. Modifica únicamente LICENSE y package.json. El aviso coincide con el texto pedido por Marcos; package.json declara `"license": "UNLICENSED"` y `"private": true`.

Esta revisión modifica documentación del revisor; no corrige ni implementa código de la app.
