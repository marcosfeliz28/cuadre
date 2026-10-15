# Guía Maestra v3.1 — Cuadre: app nativa de finanzas (iPhone + Android)

App instalable (no web) para control de gastos e ingresos, **Personal** y **Negocio** por separado, en **RD$ y US$**, pensada para publicarse en App Store y Google Play.

---

## 0. Decisiones cerradas

| Tema | Decisión |
|---|---|
| Tipo de app | Nativa instalable. **Sin web, sin PWA.** |
| Plataformas | iPhone y Android desde un solo código. |
| Tecnología | **Expo (React Native) + TypeScript**. Compilación en la nube con **EAS Build** (no necesitas Mac ni instalar Xcode/Android Studio). |
| Datos | **SQLite local** (`expo-sqlite`). Sin cuentas ni servidor para el núcleo. Los datos viven en el teléfono del usuario. |
| Usuarios | Público (clientes). Debe cumplir reglas de tiendas y privacidad. |
| Alcance | Dos libros contables separados: **Personal** y **Negocio**. Nunca se mezclan balances. |
| Monedas | **DOP y USD**. Cada movimiento guarda su moneda original y su equivalente en DOP a la tasa del día. |
| IA / OCR | El núcleo funciona **sin IA y sin internet**. La IA en la nube es opcional, va por **backend propio con autenticación** y con consentimiento del usuario. |
| Idioma | Español (RD) por defecto, textos preparados para traducir (i18n). |
| Nombre | **Cuadre** ("cuadre" es el término dominicano para cuadrar cuentas). Nombre en tiendas sugerido: **Cuadre: Control de Gastos**. Identificador: `com.marcosfeliz.cuadre`. Alternativas si el nombre está tomado en una tienda: *Mi Cuadre*, *Cuadre Fácil*, *Cuadre RD*. **Debes reservarlo en App Store Connect y Google Play Console antes de empezar a compilar** (es gratis revisar la disponibilidad al crear la ficha). |
| Modelo de negocio | **Gratis + Pro** (compras dentro de la app). Gratis: libro Personal, entrada manual/texto/voz, gastos, ingresos, balance, respaldo y restauración completos. Pro: libro Negocio, importador Excel/CSV, recibos con OCR, recurrentes y presupuestos, reportes Excel, IA opcional. Precio bajo; los montos finales se fijan en las consolas de las tiendas, no en el código. |

### Por qué Expo y no Flutter o nativo puro
- ChatGPT/Codex escribe muy bien TypeScript y Expo es el ecosistema más documentado.
- EAS Build compila iOS desde Windows en la nube.
- Una sola base de código para las dos tiendas.
- Si más adelante se necesita algo nativo, Expo lo permite con "development builds" (no se usa Expo Go en producción).

---

## 1. Qué cambió respecto a la v2.0 (y por qué)

Se **mantiene** lo bueno de la v2.0: dinero en centavos enteros, modelo normalizado, `ImportBatch`, categorías con confirmación, claves de API fuera del cliente, pruebas aisladas, modelo de IA parametrizado.

Se **corrige o agrega**:

1. **Nativa en vez de `index.html`.** Se elimina el riesgo de `file://`, del borrado de datos de Safari y del "fallback silencioso a memoria". SQLite es almacenamiento real de la app.
2. **Libro Personal / Negocio** (`ledgerId`) con categorías y balances separados.
3. **Multimoneda** (`currency`, tasa, equivalente en DOP).
4. **Reembolsos con regla de signo definida.**
5. **Duplicados fiables:** hash del contenido del archivo (no del nombre) + hash por fila + aviso entre fuentes distintas (voz vs estado de cuenta).
6. **Subtotales por verificación aritmética**, no por palabras (hay comercios llamados "Total" o "Balance").
7. **ITBIS 18% y propina legal 10%** tratados explícitamente al leer recibos.
8. **Voz:** confirmar **antes** de guardar; dictado nativo del teclado como base; fechas relativas ("ayer", "el lunes"); números hablados hasta millones.
9. **Gastos e ingresos fijos recurrentes** y **presupuestos** por categoría.
10. **Respaldo** cifrado con contraseña, recordatorio periódico y guardado vía hoja de compartir (Archivos/Drive). Restaurar con vista previa y elección entre reemplazar o fusionar. Migraciones de esquema.
11. **Bloqueo con Face ID / huella / PIN.**
12. **Pruebas en carpeta aparte**, con casos de resultado conocido que tú aportas (no se auto-califica el código).
13. **Backend con seguridad real** (autenticación, límites, tope de gasto, sin guardar imágenes).
14. **Etapa de publicación** (políticas de privacidad, fichas de tienda, revisión).

---

## 2. Costos y requisitos externos (verifícalos antes de empezar)

| Concepto | Costo / regla |
|---|---|
| Apple Developer Program | US$99/año. Necesario para TestFlight y App Store. |
| Google Play Console | US$25 una sola vez. |
| Regla de Google Play para cuentas personales nuevas | Se exige una **prueba cerrada con al menos 12 testers durante 14 días seguidos** antes de publicar en producción. Las cuentas de organización pueden estar exentas, pero requieren verificación (D-U-N-S). Confirma la regla vigente en Play Console. Ver [explicación](https://extendsclass.com/blog/google-plays-closed-testing-requirement-what-developers-need-to-know-in-2026). |
| Cuenta como persona o como empresa | Si publicas como empresa (por ejemplo Grupo MacGen SRL), Apple y Google piden verificación de la entidad (Apple usa número D-U-N-S). Decide antes de pagar: el nombre del vendedor en la tienda será el de la cuenta. |
| Política de privacidad | Obligatoria en ambas tiendas. Puede alojarse como página estática en tu dominio `marcosfeliz.com`. |
| Regla de Apple 5.1.2(i) | Desde noviembre de 2025, si la app envía datos personales a una IA de terceros, debe **decirlo claramente y pedir permiso explícito**. Ver [TechCrunch](https://techcrunch.com/2025/11/13/apples-new-app-review-guidelines-clamp-down-on-apps-sharing-personal-data-with-third-party-ai). Por eso la IA en la nube va apagada por defecto, con pantalla de consentimiento. |
| Cuenta de Expo (EAS) | Plan gratuito con cola de compilación más lenta. Suficiente para empezar. |
| Compras dentro de la app | Apple y Google exigen que las funciones digitales de pago se cobren con **sus** sistemas de compra y se quedan una comisión. Ambas tienen programas de comisión reducida (cerca del 15%) para negocios pequeños; hay que inscribirse. Verifica porcentajes y requisitos vigentes. Se propone usar RevenueCat (SDK para ambas tiendas), que tiene plan gratuito inicial; verifica sus límites. |
| Precio sugerido de partida | Pro mensual ~US$1.99, anual ~US$14.99, y opcional vitalicio ~US$29.99. Ajustable por país en las consolas. Es una propuesta, la decisión es tuya. |

---

## 3. Arquitectura

```
app/                      Pantallas (Expo Router)
src/
  domain/                 Lógica pura en TypeScript, SIN imports de React Native
    money.ts              centavos, redondeo, formato, conversión DOP/USD
    parser/               parser de texto/voz en español dominicano
    importer/             lectura de Excel/CSV, filtros, duplicados
    receipt/              reglas de recibos (subtotal, ITBIS, propina, total)
    recurring.ts          generación de movimientos recurrentes
  data/                   SQLite: esquema, migraciones, repositorios
  features/               gastos, ingresos, balance, ajustes, respaldo
  services/               voz, OCR local, biometría, compartir archivos, IA opcional
tests/                    Pruebas (Jest) + fixtures con casos reales anonimizados
```

Regla central: **todo lo que toca dinero vive en `domain/`**, es puro y se prueba en Node sin teléfono.

### 3.1 Modelo de datos (schemaVersion 3)

Reglas de dinero:
- Todo monto es **entero en centavos** (`amountMinor`), siempre **≥ 0**.
- Cada movimiento guarda `currency` (`DOP` | `USD`), el monto original y `amountBaseMinor` (equivalente en DOP) calculado con `fxRateMicros` (tasa × 1.000.000, entero) vigente **en la fecha del movimiento**.
- Redondeo único y documentado: mitad hacia arriba al centavo, en un solo lugar (`money.ts`).
- Un **reembolso** no es un monto negativo: es un movimiento con `isRefund: true` que **resta** en totales de su categoría.
- Las fechas contables son **`YYYY-MM-DD` locales** (zona `America/Santo_Domingo`, UTC-4, sin horario de verano). Las marcas de creación/edición van en UTC ISO.
- Borrado lógico (`deletedAt`) para poder deshacer y para futura sincronización.

```text
Ledger        { id, name: 'Personal'|'Negocio'|…, createdAt }
Category      { id, ledgerId, flow: 'expense'|'income', kind: 'fixed'|'variable',
                name, icon, color, keywords[], isArchived }
Transaction   { id, ledgerId, flow, date: 'YYYY-MM-DD',
                currency: 'DOP'|'USD', amountMinor, fxRateMicros, amountBaseMinor,
                categoryId, description, source: 'manual'|'voice'|'text'|'excel'|'image',
                isRefund: boolean, batchId?, recurringId?, rowHash?,
                createdAt, updatedAt, deletedAt? }
ImportBatch   { id, ledgerId, contentHash (SHA-256 del archivo), fileName,
                dateFrom, dateTo, totalBaseMinor, rowCount, createdAt, revertedAt? }
RecurringRule { id, ledgerId, flow, categoryId, currency, amountMinor,
                dayOfMonth, startDate, endDate?, isActive }
Budget        { id, ledgerId, categoryId, currency, monthlyLimitMinor }
Settings      { baseCurrency: 'DOP', locale: 'es-DO', lockEnabled, aiConsent,
                lastBackupAt, schemaVersion }
```

Notas:
- Las categorías son **por libro**: "Delivery" del Personal no es la misma que la del Negocio.
- Las palabras clave **no pueden repetirse entre flujos** (por ejemplo "mensualidad" de gasto y "pago mensual" de ingreso).
- Un "cuadre de PedidosYa" es **gasto** en el libro Personal (tus pedidos) y **ingreso** en el libro Negocio (liquidación de un comercio). El importador pregunta a qué libro y flujo va.

### 3.2 Seguridad y privacidad
- Bloqueo opcional con biometría o PIN (`expo-local-authentication`).
- Sin claves secretas en la app. Sin registros (logs) con montos ni descripciones.
- Respaldo cifrado con AES-GCM y contraseña elegida por el usuario.
- Sin cuentas ni servidor en el núcleo: no hay datos del usuario en tus servidores.

---

## 4. Etapas

Cada etapa termina con una **versión instalable en tus teléfonos** (Android: APK interno; iPhone: TestFlight) para probarla en la mano, no en simulador.

**Puntos de auditoría conmigo (Claude):** al terminar la Etapa 1, la Etapa 3 y la Etapa 6, sube el repositorio comprimido (sin `node_modules`) y lo reviso.

### Etapa 0 — Tú preparas cuentas (sin prompt)
1. Crear cuenta en Expo (expo.dev) y en GitHub.
2. Decidir: cuenta como persona o como empresa. Pagar Apple Developer (US$99/año) y Google Play (US$25).
3. Reservar el nombre **Cuadre** (o una alternativa de la sección 0) al crear la ficha de la app en App Store Connect y en Google Play Console.
4. **Puede esperar hasta antes de la Etapa 3:** reunir 2 o 3 archivos reales (un cuadre de PedidosYa, un estado de cuenta, un recibo con ITBIS) con los datos personales borrados, y **anotar a mano el total correcto de cada uno**. Sirven para comprobar que la app suma bien. Mientras tanto, Codex crea archivos de ejemplo inventados con totales conocidos.

### Etapa 1 — Núcleo, libros, SQLite y primera versión instalable

```text
Actúa como arquitecto senior de apps móviles. Vamos a construir una app nativa de finanzas con Expo (React Native) + TypeScript para iPhone y Android, en español de República Dominicana. NO es una app web: no uses PWA, ni HTML suelto, ni localStorage.

REGLAS DE ARQUITECTURA (obligatorias)
- Carpeta `src/domain/` con lógica pura en TypeScript, sin imports de React Native. Allí vive todo lo que toca dinero.
- Persistencia en SQLite con `expo-sqlite`, con sistema de migraciones numeradas (schemaVersion 3).
- Dinero SIEMPRE en centavos enteros (`amountMinor` ≥ 0). Prohibido usar float para dinero. Redondeo mitad hacia arriba, definido en un solo lugar (`money.ts`).
- Fechas contables en formato `YYYY-MM-DD` locales (zona America/Santo_Domingo). Marcas de creación/edición en UTC ISO.
- Borrado lógico (`deletedAt`).
- Sin claves secretas en la app. Sin logs con montos ni descripciones.

MODELO DE DATOS
Implementa exactamente: Ledger, Category, Transaction, ImportBatch, RecurringRule, Budget, Settings con estos campos:
- Ledger { id, name, createdAt }. Crea "Personal" y "Negocio" al primer arranque.
- Category { id, ledgerId, flow: expense|income, kind: fixed|variable, name, icon, color, keywords[], isArchived }. Las categorías son por libro. Las palabras clave no pueden repetirse entre flujos.
- Transaction { id, ledgerId, flow, date, currency: DOP|USD, amountMinor, fxRateMicros, amountBaseMinor, categoryId, description, source, isRefund, batchId?, recurringId?, rowHash?, createdAt, updatedAt, deletedAt? }.
- Un reembolso es un movimiento con isRefund=true que RESTA en los totales de su categoría. Nunca se guardan montos negativos.
- amountBaseMinor = equivalente en DOP calculado con fxRateMicros (tasa × 1.000.000, entero) de la fecha del movimiento. Para DOP, la tasa es 1.000.000.
- ImportBatch, RecurringRule, Budget y Settings: crea las tablas y repositorios, aunque las pantallas lleguen en etapas posteriores.
- La app tendrá versión Gratis y Pro. Crea desde ya en `src/domain/entitlements.ts` una función única `can(feature)` con un plan `FREE` y otro `PRO`, y úsala para decidir qué funciones están disponibles. En esta etapa todo se desbloquea con un interruptor de desarrollo; las compras reales llegan en la Etapa 7. Gratis: libro Personal, entrada manual, texto y voz, gastos, ingresos, balance, respaldo y restauración. Pro: libro Negocio, importador, recibos, recurrentes y presupuestos, reportes Excel, IA.

PANTALLAS (Expo Router, diseño limpio inspirado en Monefy y Spendee)
1. Selector de libro (Personal / Negocio) siempre visible; los balances NUNCA se mezclan entre libros.
2. Selector de mes en cabecera.
3. Pestaña GASTOS: tarjetas de "Gastos Fijos" y "Gastos Variables" por categoría, con total del mes y gráfico de anillo con el total en el centro.
4. Pestaña INGRESOS: simétrica, con "Ingresos Fijos" e "Ingresos Variables".
5. Pestaña BALANCE: ingresos vs gastos y flujo neto del mes, por moneda y consolidado en DOP.
6. Al tocar una categoría: lista de movimientos del mes con crear, editar, cambiar categoría, eliminar y deshacer.
7. Formulario de movimiento: monto, moneda (DOP/USD), fecha, categoría, descripción, reembolso sí/no. Si la moneda es USD, pide o sugiere la tasa del día y permite editarla.
8. Ajustes: bloqueo con biometría/PIN (`expo-local-authentication`), gestión de categorías (crear, archivar), moneda base DOP.
9. Categorías iniciales sugeridas por libro (editables). En Personal: Universidad y Educación (fijo), Vivienda y Servicios (fijo), Suscripciones (fijo), Delivery y Comida, Propinas, Transporte, Otros (variables); Ingresos: Salario/Nómina (fijo), Freelance/Servicios, Otros ingresos (variables). En Negocio: categorías propias de ventas y gastos operativos.

ERRORES VISIBLES
- Si la base de datos falla al abrir, muestra una pantalla de error clara y bloquea el uso. PROHIBIDO continuar guardando en memoria sin avisar.

PRUEBAS
- Carpeta `tests/` con Jest, ejecutable en Node sin teléfono: money.ts (suma, redondeo, conversión USD→DOP, reembolsos), agregaciones por mes/categoría/libro, y migraciones.
- NO pongas las pruebas dentro de la app. Escribe al menos 25 casos y deja un archivo `tests/fixtures/` listo para que yo agregue casos con resultado esperado.

ENTREGA
- Estructura completa del repositorio, archivos completos (sin "// ..." ni omisiones), `README.md` con comandos exactos para: instalar dependencias, correr pruebas, y generar (a) un APK de prueba para Android y (b) un build para TestFlight usando EAS Build desde Windows. Incluye `eas.json` con perfiles `development`, `preview` (distribución interna) y `production`.
- Al final, lista qué quedó pendiente y qué decisiones tomaste que yo deba validar.
```

### Etapa 2 — Entrada natural (texto y voz), recurrentes y presupuestos

```text
Continuamos con la ETAPA 2 sobre el repositorio actual. No rompas lo anterior; entrega solo los archivos nuevos o modificados, completos.

1. ENTRADA NATURAL
- Barra de texto natural siempre disponible en GASTOS e INGRESOS. En iPhone y Android el usuario puede usar el dictado nativo del teclado; además, si es viable, agrega botón de micrófono con reconocimiento de voz en es-DO (con alternativa es-ES). Si no hay voz disponible, el texto sigue 100% operativo.
- La voz NUNCA guarda directamente: siempre muestra una tarjeta de confirmación con monto, moneda, fecha, categoría y libro editables, y solo guarda al tocar "Confirmar".

2. PARSER DETERMINISTA EN ESPAÑOL DOMINICANO (en `src/domain/parser/`, puro y probado)
- Flujo: gasto ("di", "gasté", "pagué", "compré", "me cobraron", "propina") vs ingreso ("recibí", "me pagaron", "cobré", "ingresé", "depositaron", "vendí", "gané"). Sin verbo: usa la pestaña activa.
- Montos: "1,200.50", "15000", "RD$ 200", "$50", "50 dólares", "mil doscientos cincuenta", "dos mil quinientos", "un millón". Todo a centavos enteros. Detecta moneda (pesos / dólares / US$ / USD).
- Fechas relativas: "hoy", "ayer", "anteayer", "el lunes", "el 5". Por defecto, hoy en America/Santo_Domingo.
- Categoría por palabras clave normalizadas (sin tildes, minúsculas, singularización básica). Si hay varias candidatas, o ninguna, pide elegir. NUNCA crea categorías sin confirmación.
- Si el monto es dudoso (por ejemplo "200" vs "2000" por voz), resáltalo en la tarjeta de confirmación.

3. GASTOS E INGRESOS FIJOS RECURRENTES
- Pantalla para crear reglas (RecurringRule): categoría, monto, moneda, día del mes. Al abrir la app y al cambiar de mes, genera los movimientos del mes que falten, sin duplicarlos (un movimiento por regla por mes), marcados con `recurringId`.

4. PRESUPUESTOS
- Límite mensual por categoría (Budget). Barras de progreso en las tarjetas y aviso visual al pasar del 80% y del 100%. Notificación local opcional.

5. PRUEBAS
- Al menos 40 casos del parser en `tests/`: gastos, ingresos, propinas con "di", montos con comas y decimales, números en palabras hasta millones, USD, fechas relativas, frases ambiguas, y generación de recurrentes sin duplicados.
- Deja en `tests/fixtures/parser-cases.json` el formato exacto para que yo agregue frases reales con su resultado esperado.

Termina con una lista de modismos o casos que el parser NO cubre, para que yo decida qué agregar.
```

### Etapa 3 — Importador de Excel/CSV con duplicados fiables

```text
ETAPA 3: Importación de Excel (.xlsx, .xls) y CSV con bandeja de preimportación obligatoria. Entrega solo archivos nuevos o modificados, completos.

REGLAS
- Lectura con una librería mantenida y de procedencia oficial; fija la versión exacta en `package.json` y explícame de dónde viene y por qué. Todo el procesamiento ocurre en el teléfono.
- Al importar, el usuario elige LIBRO (Personal/Negocio) y FLUJO (gasto/ingreso). Un cuadre de PedidosYa es gasto en Personal e ingreso en Negocio; no lo asumas.
- Mapeo automático de columnas Fecha / Concepto / Monto, con desplegables para corregirlo. Soporta moneda por columna o una moneda para todo el archivo.
- Montos negativos o devoluciones → `isRefund: true`, mostrados claramente.

SUBTOTALES (verificación aritmética, no solo palabras)
- NO desmarques filas solo por contener "total" o "balance": hay comercios con esos nombres (por ejemplo gasolineras). 
- Marca una fila como "probable total/subtotal" si su monto es igual a la suma de las demás (o de las demás + ITBIS), o si coincide con una fila de resumen al final del archivo. Se SUGIERE desmarcarla, nunca se desmarca sola sin que el usuario lo vea.

DUPLICADOS
- `contentHash`: SHA-256 del contenido del archivo (no del nombre). Si ya existe un ImportBatch igual, bloquea con aviso y muestra cuándo se importó.
- `rowHash` por fila: fecha + concepto normalizado + monto + número de ocurrencia dentro del archivo. Marca las filas que ya existen en la base (por ejemplo cuando un cuadre se solapa con otro).
- Aviso (sin bloquear) cuando una fila coincide en fecha y monto con un movimiento de otra fuente (por ejemplo, ya dictado por voz).

BANDEJA DE PREIMPORTACIÓN
- Muestra la suma exacta de las filas marcadas en centavos, por moneda, y la categoría destino sugerida.
- Opciones: (a) importar como 1 registro consolidado, o (b) importar todas las filas. Ambas quedan vinculadas al `batchId` y se pueden REVERTIR completas.

PRUEBAS
- Usa los archivos de `tests/fixtures/` con el total esperado que yo anoté: el total importado debe coincidir al centavo. Añade pruebas de: archivo renombrado, archivos solapados, fila tipo "Total" que sea un comercio real, reembolsos, y archivo corrupto.
```

### Etapa 4 — Recibos e imágenes (OCR local primero)

```text
ETAPA 4: Extracción de recibos y capturas (cámara, galería, portapapeles). Entrega solo archivos nuevos o modificados, completos.

MOTOR
- Nivel 1 (por defecto, en el dispositivo, sin enviar nada fuera): OCR nativo en el teléfono (Apple Vision en iPhone, ML Kit en Android) mediante una librería compatible con Expo development builds. Investiga cuál está mantenida y compatible con la versión actual de Expo, propón la mejor y explica su riesgo. Esto exige development build (no Expo Go).
- Nivel 2 (opcional, apagado por defecto): envío al backend propio de la Etapa 6, solo si el usuario activó el consentimiento de IA en Ajustes.
- La imagen se procesa en memoria y se descarta al cerrar la bandeja. No se guarda ni se sube sin consentimiento.

RECIBOS (reglas fiscales de RD)
- Separa ítems, Subtotal, ITBIS (18%), Propina legal (10%) y Total pagado.
- Verifica la aritmética: subtotal + ITBIS + propina debe igualar el total (con tolerancia de redondeo de centavos). Si no cuadra, resáltalo.
- Bandeja de revisión obligatoria con 3 opciones: (1) registrar solo el Total pagado, (2) registrar ítems + ITBIS + propina, comprobado contra el total, (3) registrar solo ítems seleccionados (avisa que omite impuestos y propina).
- Todo monto y descripción editable antes de confirmar.

PRUEBAS
- Pruebas del módulo `receipt/` con textos de recibos reales anonimizados (sin depender del OCR): ITBIS, propina, descuentos, redondeos, líneas ilegibles. Total esperado anotado por mí en fixtures.
```

### Etapa 5 — Respaldo, restauración y reportes

```text
ETAPA 5: Respaldo, restauración, exportación y migraciones. Entrega solo archivos nuevos o modificados, completos.

1. RESPALDO
- Exportar todo (ambos libros) a un archivo JSON versionado, CIFRADO con AES-GCM y una contraseña elegida por el usuario (derivación de clave segura, con sal aleatoria). Guardarlo con la hoja de compartir del sistema (Archivos, iCloud Drive, Google Drive, WhatsApp).
- Mostrar en Ajustes la fecha del último respaldo y un recordatorio local si pasan más de 14 días.

2. RESTAURACIÓN
- Vista previa antes de aplicar (conteo de movimientos por libro y rango de fechas).
- El usuario elige REEMPLAZAR o FUSIONAR (con detección de duplicados por id y rowHash).
- Rechazo seguro de archivos corruptos o con contraseña incorrecta, sin tocar los datos actuales.
- Acepta respaldos de versiones anteriores del esquema mediante migraciones; rechaza solo versiones futuras con un mensaje claro.

3. REPORTES
- Exportar el mes a Excel (.xlsx) con hojas: Resumen, Gastos, Ingresos y Balance, separado por libro y moneda, y compartirlo con la hoja de compartir.

4. PRUEBAS
- Ida y vuelta (exportar → restaurar) con igualdad exacta en centavos; contraseña incorrecta; archivo truncado; migración v2→v3; fusión sin duplicados.
```

### Etapa 6 — IA en la nube opcional con backend seguro

```text
ETAPA 6: Backend opcional para interpretar texto e imágenes con IA. Entrega dos bloques: cliente (app) y servidor.

PRINCIPIOS
- Está APAGADO por defecto. Pantalla de consentimiento explícito antes de activarlo, que diga: qué datos se envían (texto o imagen del comprobante), a qué proveedor, para qué, y que se pueden desactivar en cualquier momento. Esto es obligatorio por las reglas de Apple (5.1.2) y Google.
- La app nunca contiene una clave de IA.

SERVIDOR (serverless, por ejemplo Cloudflare Worker o función en la nube; propón la opción más simple y barata)
- Rutas `POST /v1/interpretar` y `POST /v1/extraer-imagen`, con salida estructurada (JSON Schema) validada.
- Autenticación: token por instalación firmado, con verificación de integridad de la app (App Attest en iOS y Play Integrity en Android) o, como mínimo, un token revocable por dispositivo.
- Límite de peticiones por dispositivo, tamaño máximo de imagen, y TOPE DE GASTO diario/mensual del proveedor de IA con corte automático.
- No guardar imágenes ni textos; los logs no incluyen contenido ni montos.
- Modelo y clave solo en variables de entorno (`AI_MODEL`, `AI_API_KEY`). Confirma en la documentación oficial las fechas de retiro de los modelos antes de fijar uno.

CLIENTE
- Ajustes: interruptor de IA con consentimiento, estado del servicio y botón de "borrar mi identificador".
- Siempre pasar por la bandeja de revisión manual; la IA propone, el usuario confirma.

PRUEBAS
- Pruebas de contrato del esquema de respuesta, de límites, de token inválido y de tope de gasto agotado.
```

### Etapa 7 — Versión Gratis + Pro (compras dentro de la app)

```text
ETAPA 7: Modelo Gratis + Pro. Entrega solo archivos nuevos o modificados, completos.

- Implementa las compras con RevenueCat (`react-native-purchases`) para App Store y Google Play, o con StoreKit/Google Play Billing directo si lo justificas mejor. Requiere development build. Explica tu elección y su costo.
- Productos: Pro mensual, Pro anual y Pro vitalicio (opcional). Los precios se configuran en las consolas de las tiendas, NUNCA en el código.
- Conecta `can(feature)` de `src/domain/entitlements.ts` con el estado real de la suscripción.
  - Gratis: libro Personal, entrada manual/texto/voz, gastos, ingresos, balance, respaldo y restauración completos.
  - Pro: libro Negocio, importador Excel/CSV, recibos, recurrentes y presupuestos, reportes Excel, IA opcional.
- Reglas obligatorias:
  - NUNCA se bloquean ni se ocultan los datos del usuario. Si vence Pro, todo lo guardado sigue visible y exportable; solo se bloquea crear con funciones Pro.
  - Botón "Restaurar compras" visible (lo exigen las tiendas).
  - Pantalla de precios clara: precio, periodo de renovación, cómo cancelar, enlaces a política de privacidad y términos. Sin trucos ni presión.
  - El estado Pro se verifica con el proveedor y se guarda en caché local para funcionar sin internet por un tiempo definido.
- Pruebas: compra, restauración, vencimiento, reembolso y sin internet, en modo sandbox / TestFlight. Pruebas unitarias de `can(feature)` para cada función y plan.
```

### Etapa 8 — Publicación en App Store y Google Play

```text
ETAPA 8: Preparación para publicar. Entrega documentos y configuración; no cambies la lógica de la app.

1. Checklist de cumplimiento para App Store y Google Play: etiquetas de privacidad de Apple (App Privacy), formulario "Seguridad de los datos" de Google, clasificación de edad, permisos mínimos declarados (cámara, micrófono, biometría, notificaciones), y justificación de cada uno.
2. Borrador de Política de Privacidad en español (y versión en inglés) coherente con lo que la app realmente hace: datos locales en el teléfono, sin cuentas, IA opcional con consentimiento. Marcar qué debe revisar un abogado.
3. Aviso dentro de la app: "Esta app es una herramienta de registro y no ofrece asesoría financiera, fiscal ni legal."
4. Textos de ficha de tienda (nombre, subtítulo, descripción, palabras clave) y lista exacta de capturas requeridas por tamaño de pantalla de iPhone y Android.
5. Íconos y pantalla de inicio (splash) en todos los tamaños requeridos.
6. Pasos de EAS: perfil `production`, firma de iOS y Android, subida con `eas submit`, TestFlight y prueba cerrada de Google Play (incluye el requisito de testers vigente).
7. Plan de pruebas manuales en un iPhone y un Android físicos antes de enviar, incluyendo: modo avión, rotación, tamaño de letra grande, modo oscuro, restaurar respaldo en un teléfono nuevo.
```

---

## 5. Criterios de aceptación globales

- Cada total de un archivo de prueba coincide **al centavo** con el que anotaste a mano.
- Ningún flujo guarda en memoria sin avisar; si falla la base de datos, la app lo dice.
- Restaurar un respaldo en otro teléfono reproduce exactamente los mismos totales.
- Los balances de Personal y Negocio nunca se suman entre sí.
- La app funciona completa **sin internet y sin IA**.
- Un APK/TestFlight de cada etapa se prueba en un iPhone y un Android físicos.

## 6. Qué no entra (todavía)

- Sincronización entre dispositivos o con la nube (requeriría cuentas y servidor; se puede hacer en una versión 2).
- Conexión automática con bancos.
- Cumplimiento fiscal DGII/NCF (la app es de control interno, no facturación; la facturación sigue en Adm Cloud).

## 7. Pendientes para ti

1. Reservar el nombre **Cuadre** en ambas tiendas (o elegir una alternativa).
2. Cuenta de tienda como persona o como empresa.
3. Confirmar los precios de Pro (la propuesta de la sección 2 es solo un punto de partida).
4. Dónde alojarás la política de privacidad (propuesta: una página en `marcosfeliz.com`).
5. **Más adelante (antes de la Etapa 3):** los 2 o 3 archivos reales sin datos personales, con su total correcto anotado a mano.
