/** Números en palabras (español) hasta cientos de millones. Enteros puros. */

type Kind = 'unit' | 'teen' | 'tens' | 'hundred' | 'thousand' | 'million' | 'y';

const UNITS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
};
// 10-29 se tratan igual: solo caben donde no hay decenas ni unidades previas.
const TEENS: Record<string, number> = {
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16,
  diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21,
  veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
  veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
};
const TENS: Record<string, number> = {
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
};
const HUNDREDS: Record<string, number> = {
  cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
  cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600,
  seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800,
  novecientos: 900, novecientas: 900,
};

const has = (table: Record<string, number>, w: string): boolean => Object.prototype.hasOwnProperty.call(table, w);

export function isNumberWord(w: string): boolean {
  return has(UNITS, w) || has(TEENS, w) || has(TENS, w) || has(HUNDREDS, w) || w === 'mil' || w === 'millon' || w === 'millones';
}

export interface NumberWordsResult {
  /** Valor entero (no centavos). */
  value: number;
  /** Cantidad de palabras consumidas desde el inicio. */
  count: number;
}

/**
 * Lee el número en palabras más largo posible desde el inicio de `words`.
 * Se detiene en el primer token que no encaje; devuelve null si no hay número o es 0.
 */
export function parseNumberWords(words: readonly string[]): NumberWordsResult | null {
  let total = 0;
  let part = 0;
  let last: Kind | null = null;
  let seenThousand = false;
  let seenMillion = false;
  let count = 0;
  let k = 0;
  while (k < words.length) {
    const w = words[k] ?? '';
    if (w === 'y') {
      const next = words[k + 1];
      if (last === 'tens' && next !== undefined && has(UNITS, next)) {
        last = 'y';
        k += 1;
        count += 1;
        continue;
      }
      break;
    }
    if (has(HUNDREDS, w)) {
      if (part !== 0) break;
      part += HUNDREDS[w] ?? 0;
      last = 'hundred';
    } else if (has(TEENS, w)) {
      if (part % 100 !== 0) break;
      part += TEENS[w] ?? 0;
      last = 'teen';
    } else if (has(TENS, w)) {
      if (part % 100 !== 0) break;
      part += TENS[w] ?? 0;
      last = 'tens';
    } else if (has(UNITS, w)) {
      if (!(part % 100 === 0 || last === 'y')) break;
      part += UNITS[w] ?? 0;
      last = 'unit';
    } else if (w === 'mil') {
      if (seenThousand) break;
      total += (part === 0 ? 1 : part) * 1000;
      part = 0;
      seenThousand = true;
      last = 'thousand';
    } else if (w === 'millon' || w === 'millones') {
      if (seenMillion || seenThousand) break;
      if (part === 0 && k !== 0) break;
      total += (part === 0 ? 1 : part) * 1_000_000;
      part = 0;
      seenMillion = true;
      last = 'million';
    } else {
      break;
    }
    k += 1;
    count += 1;
  }
  const value = total + part;
  if (count === 0 || value === 0) return null;
  return { value, count };
}
