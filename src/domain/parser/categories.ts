import type { Flow } from '../types';
import { normalizeText, phraseForms, STOP_WORDS, withinOneEdit, wordsOf } from './normalize';
import type { CategoryCandidate, ParserCategory } from './types';

const SCORE_PER_TOKEN = 10;
const EXACT_BONUS = 2;
const FUZZY_SCORE = 6;
const FUZZY_MIN_LENGTH = 6;
const MAX_WINDOW = 4;

interface PreparedKeyword {
  raw: string;
  tokens: string[];
  forms: Set<string>;
}

function prepare(raw: string): PreparedKeyword | null {
  const tokens = wordsOf(normalizeText(raw).text);
  if (tokens.length === 0 || tokens.every((t) => STOP_WORDS.has(t))) return null;
  return { raw, tokens, forms: new Set(phraseForms(tokens)) };
}

/**
 * Puntúa las categorías del flujo dado contra las palabras del segmento.
 * Coincidencia por frase (varias palabras valen más), singularización básica,
 * unión de palabras partidas por el dictado ("pedidos ya" ~ "pedidosya") y,
 * solo para palabras clave de 6+ letras, un error de dictado de una letra.
 * Las palabras clave pueden repetirse entre categorías y flujos: aquí solo
 * se consideran las del flujo del movimiento.
 */
export function matchCategories(
  words: readonly string[],
  categories: readonly ParserCategory[],
  flow: Flow,
): CategoryCandidate[] {
  const out: CategoryCandidate[] = [];
  for (const cat of categories) {
    if (cat.flow !== flow) continue;
    let best: CategoryCandidate | null = null;
    for (const raw of [...cat.keywords, cat.name]) {
      const kw = prepare(raw);
      if (!kw) continue;
      const n = kw.tokens.length;
      let score = 0;
      for (let size = 1; size <= Math.min(MAX_WINDOW, words.length); size++) {
        for (let i = 0; i + size <= words.length; i++) {
          const win = words.slice(i, i + size);
          if (phraseForms(win).some((f) => kw.forms.has(f))) {
            const exact = win.join(' ') === kw.tokens.join(' ');
            score = Math.max(score, n * SCORE_PER_TOKEN + (exact ? EXACT_BONUS : 0));
          } else if (size === 1 && n === 1) {
            const w = win[0] ?? '';
            const k = kw.tokens[0] ?? '';
            if (k.length >= FUZZY_MIN_LENGTH && w.length >= FUZZY_MIN_LENGTH && withinOneEdit(w, k)) {
              score = Math.max(score, FUZZY_SCORE);
            }
          }
        }
      }
      if (score > 0 && (!best || score > best.score)) {
        best = { categoryId: cat.id, name: cat.name, score, matchedKeyword: raw };
      }
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'es') || a.categoryId.localeCompare(b.categoryId));
}

/** ¿Los dos primeros candidatos empatan? Entonces la interfaz debe pedir elegir. */
export function isAmbiguous(candidates: readonly CategoryCandidate[]): boolean {
  const first = candidates[0];
  const second = candidates[1];
  return first !== undefined && second !== undefined && first.score === second.score;
}

/**
 * Texto sugerido para una categoría nueva: el primer sintagma de la descripción
 * (hasta 3 palabras, antes de la primera preposición o coma). Nunca crea nada.
 */
export function suggestConcept(description: string): string | null {
  const chunks = description.split(/\s+/).filter((c) => c.length > 0);
  const picked: string[] = [];
  for (const chunk of chunks) {
    const bare = normalizeText(chunk).text.replace(/[^a-z0-9]/g, '');
    if (bare.length === 0) continue;
    if (STOP_WORDS.has(bare)) {
      if (picked.length === 0) continue;
      break;
    }
    picked.push(chunk.replace(/^[\s"'¿?¡!()[\]{}.,;:\-–—]+|[\s"'¿?¡!()[\]{}.,;:\-–—]+$/g, ''));
    if (/[,;.]$/.test(chunk) || picked.length >= 3) break;
  }
  const concept = picked.join(' ').toLowerCase().trim();
  return concept.length > 0 ? concept : null;
}
