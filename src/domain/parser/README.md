# Parser de entrada natural (español dominicano)

Módulo puro de `src/domain/parser/`: sin React Native, Expo, red, reloj ni logs. Convierte una frase de texto o dictado en uno o más movimientos **propuestos**. Nunca guarda ni crea categorías: la interfaz debe mostrar siempre la tarjeta de confirmación.

## API pública

```ts
import { parseNaturalInput } from '@/src/domain/parser';

parseNaturalInput(text: string, ctx: ParserContext): ParseResult
```

- `ParserContext = { today: 'YYYY-MM-DD'; activeFlow: Flow; categories: Pick<Category,'id'|'name'|'flow'|'kind'|'keywords'>[] }`. Si `today` no es una fecha válida, lanza `Error`. Pasar solo categorías no archivadas.
- `ParseResult = { items: ParsedItem[]; warnings: ParseWarning[] }`. `warnings` son avisos globales (`empty_input`, `no_amount`, `amount_invalid`, `amount_negative`, `amount_zero`). Un signo menos pegado a un monto (`-100`, `−100`, `-$100`, `$-100`) se rechaza con `amount_negative` y no genera propuesta; un guion con espacios ("Taxi - 100"), de fechas o de teléfonos no es signo. Los reembolsos se expresan con palabras.
- `ParsedItem`: `flow`, `flowReason` (`'verbo' | 'pestaña activa'`), `amountMinor` (entero > 0, centavos), `currency` (`'DOP' | 'USD'`), `date`, `isRefund`, `description`, `segment`, `categoryCandidates` (`{categoryId,name,score,matchedKeyword}` por puntaje descendente), `unmatchedConcept` (`string | null`), `warnings`.
- Códigos de aviso por movimiento: `amount_doubtful`, `separator_ambiguous`, `multiple_amounts`, `currency_ambiguous`, `future_date`, `date_invalid`, `category_ambiguous`. Los mensajes son genéricos en español y no incluyen montos ni descripciones.

Archivos: `normalize` (tildes, singular, tokens), `numbers` (números en palabras), `amounts`, `dates`, `flow` (verbos, reembolsos, segmentos), `categories`, `types`, `index`.

## Decisiones

- **Dinero**: solo enteros. Dígitos con `parseAmountToMinor`; multiplicadores ("2 mil", "1.5 millones"): la mantisa se convierte con `parseAmountToMinor` y se multiplica con BigInt exacto (`scaleMinor`), con tope `MAX_SAFE_MINOR`; NO se usa `convertToBaseMinor` porque su segundo argumento es una tasa de cambio con tope. Palabras: entero × 100. Rango máximo el de `money.ts`.
- **Moneda**: `RD$`, `pesos`, `dop` → DOP; `US$`, `dólares`, `usd` → USD. `$` solo → DOP con aviso `currency_ambiguous`. Sin indicación → DOP. Una moneda suelta en el segmento aplica al monto si este no trae la suya.
- **Separadores**: `1,200` y `1.200.000` son miles sin aviso; `1.200` (un punto + 3 dígitos) vale 1200 y avisa `separator_ambiguous`. `1 200` (dictado con espacio) se une y avisa `amount_doubtful`.
- **Monto dudoso** (`amount_doubtful`): menos de RD$1, más de RD$1,000,000 / US$100,000, ceros a la izquierda, `1 200`, o moneda prefijo y sufijo en conflicto.
- **Cantidades**: un número ≤ 20 sin moneda seguido de un sustantivo ("3 pizzas") se descarta como cantidad si hay otro monto más creíble. Un "un/una/uno" suelto nunca es monto sin moneda.
- **Flujo**: verbo más cercano antes del monto (o primero después). "propina" solo orienta a gasto si no hay otro verbo ("recibí 300 de propina" es ingreso). Sin verbo en el segmento: hereda el del segmento anterior; si no, `activeFlow`.
- **Reembolsos**: `isRefund: true`. "me devolvieron/me reembolsaron" → flujo gasto (razón `verbo`); "reembolso/devolución" genéricos → `activeFlow` (razón `pestaña activa`); un verbo explícito en el segmento manda.
- **Varios montos**: un segmento por monto; la frontera es el último separador ("y", coma, "también", "luego"…) del hueco entre montos. Sin separador, las palabras sueltas se quedan con el monto anterior. Cada movimiento lleva `multiple_amounts`.
- **Fechas** (solo respecto a `ctx.today`): hoy, ayer, anteayer / antes de ayer, anoche, mañana y pasado mañana (futuras, con aviso), "esta mañana/tarde/noche" (hoy), "hace N días/semanas" (N en dígitos o palabras), "el lunes" (también "el lunes pasado"/"el pasado lunes": el más reciente **anterior a hoy**; si hoy es lunes, es el de hace 7 días), "el 5" (la ocurrencia más reciente no futura), "el 5 de octubre [de 2025]" (año por defecto el de hoy). Una sola mención de fecha aplica a todos los movimientos; con varias, cada segmento usa la suya y, si no tiene, hoy. Fecha futura → `future_date`; inexistente ("31 de febrero") → `date_invalid` y usa hoy. "Santo Domingo" no cuenta como "domingo".
- **Categorías**: palabras clave y nombre de categoría, normalizados, por frase (más palabras = más puntaje: 10 por palabra, +2 si es exacta), singularización básica, palabras partidas por el dictado ("pedidos ya" = "pedidosya") y un error de una letra solo en palabras clave de 6+ letras (puntaje 6). Solo se consideran categorías del **flujo del movimiento** (decisión v3.2 nº 9: las palabras clave pueden repetirse entre flujos). Empate en el primer lugar → `category_ambiguous`. Sin candidatos → `unmatchedConcept` (primer sintagma de la descripción, hasta 3 palabras, en minúsculas); si hay candidatos es `null`.
- **Descripción**: sale del texto original (conserva tildes y mayúsculas) sin verbo, monto, moneda, fecha ni preposiciones/artículos de los bordes.

## Lo que NO cubre (decisión del dueño)

- Modismos y jerga de montos o dinero (por ejemplo palabras para "un millón" o "mil pesos" como apodos), "k" ("2k"), "medio millón", "dos y medio", "con cincuenta centavos", "peso con 50".
- Números en palabras con centavos o fracciones, "mil millones" o más, números ordinales, "veinte y cinco" (con "y" tras veinte), "treinta cinco" sin "y".
- Fechas: "antier", "la semana pasada", "el mes pasado", "hace un mes", "el fin de semana", "a principios de mes", formato numérico "5/10" o "05-10-2026", horas ("a las 3").
- Verbos fuera de la lista: ahorrar, transferir/enviar, depositar a mi propia cuenta ("deposité"), prestar, "devolví" (yo devolví un producto), infinitivos ("gastar"), tiempos que no sean pretérito de 1ª persona o las frases listadas, voseo y otras formas. No hay corrección difusa de verbos (evita confundir "recibí" con "recibo").
- "cobré" se lee siempre como verbo de ingreso (nunca como el metal "cobre").
- Cuentas, tarjetas, efectivo o transferencias (fuera del alcance v3.2 nº 1); ITBIS y propina como líneas separadas de una factura (decisión v3.2 nº 7 se resuelve en otra capa).
- Negaciones y correcciones en la misma frase ("no, mejor 300"), condicionales o hipótesis.
- Varios montos sin separador ni verbo entre ellos ("comida 500 taxi 200"): las palabras previas al segundo monto se quedan con el primero.
- Cantidades mayores de 20 seguidas de un sustantivo se toman como monto ("21 camisas por 1000" produce dos movimientos); y un precio ≤ 20 seguido de un sustantivo sin moneda ("gasté 15 comida") se descarta si hay otro monto en la frase.
- Nombres propios que coinciden con días o meses ("Domingo", "Marzo", "Mayo") se leen como fecha.
- Idiomas distintos al español (inglés/portugués), números romanos, cifras con letras ("2K", "1M").
- Reconocimiento de voz y teclado: el parser solo recibe texto.
