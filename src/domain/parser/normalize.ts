/**
 * Normalización de texto en español dominicano: minúsculas, sin tildes,
 * con mapa de posiciones hacia el texto original (para recuperar la
 * descripción con sus tildes y mayúsculas).
 */

export interface NormalizedText {
  original: string;
  /** Texto normalizado. Misma longitud que `map`. */
  text: string;
  /** map[i] = índice en `original` del carácter normalizado i. */
  map: number[];
}

const COMBINING = /[̀-ͯ]/;
const KEPT = /[a-z0-9$.,;%]/;

export function normalizeText(original: string): NormalizedText {
  let text = '';
  const map: number[] = [];
  let idx = 0;
  for (const cp of original) {
    for (const ch of cp.normalize('NFD')) {
      if (COMBINING.test(ch)) continue;
      for (const c of ch.toLowerCase()) {
        text += KEPT.test(c) ? c : ' ';
        map.push(idx);
      }
    }
    idx += cp.length;
  }
  return { original, text, map };
}

export interface Token {
  text: string;
  start: number;
  end: number;
  kind: 'num' | 'word' | 'sym';
}

const TOKEN_RE = /rd\$|us\$|\$|\d+(?:[.,]\d+)*|[a-z]+/g;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const m of text.matchAll(TOKEN_RE)) {
    const t = m[0];
    const start = m.index ?? 0;
    const first = t.charAt(0);
    const kind: Token['kind'] = first === '$' || t === 'rd$' || t === 'us$' ? 'sym' : /\d/.test(first) ? 'num' : 'word';
    tokens.push({ text: t, start, end: start + t.length, kind });
  }
  return tokens;
}

export const STOP_WORDS: ReadonlySet<string> = new Set([
  'a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'la', 'las', 'lo', 'los', 'mi', 'mis', 'o',
  'para', 'pa', 'pal', 'por', 'que', 'se', 'sin', 'su', 'sus', 'u', 'un', 'una', 'unas', 'uno',
  'unos', 'y', 'es', 'fue', 'eh', 'este', 'esta', 'pues', 'bueno', 'um', 'ok', 'tambien',
  'ademas', 'luego', 'despues', 'como', 'le', 'les', 'me', 'nos',
]);

/**
 * Formas posibles de una palabra al singularizar. Dos palabras coinciden
 * si comparten alguna forma ("farmacias" ~ "farmacia", "luces" ~ "luz").
 */
export function wordForms(w: string): string[] {
  const forms = [w];
  if (w.length > 3) {
    if (w.endsWith('ces')) forms.push(`${w.slice(0, -3)}z`);
    if (w.endsWith('es')) forms.push(w.slice(0, -2));
    if (w.endsWith('s')) forms.push(w.slice(0, -1));
  }
  return forms;
}

/** Formas de una frase: los tokens previos se unen y se singulariza el último. */
export function phraseForms(tokens: readonly string[]): string[] {
  if (tokens.length === 0) return [];
  const prefix = tokens.slice(0, -1).join('');
  return wordForms(tokens[tokens.length - 1] ?? '').map((f) => prefix + f);
}

export function wordsOf(normalized: string): string[] {
  return normalized.match(/[a-z0-9]+/g) ?? [];
}

/** ¿Distancia de edición <= 1? (inserción, borrado o sustitución). */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1);
  if (la > lb) return a.slice(i + 1) === b.slice(i);
  return a.slice(i) === b.slice(i + 1);
}
