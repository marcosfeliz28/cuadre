import { parseNumberWords } from './numbers';

/** Aritmética de fechas civiles con enteros (sin Date ni reloj del sistema). */

export interface Ymd { y: number; m: number; d: number }

export function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function civilFromDays(z0: number): Ymd {
  const z = z0 + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: m <= 2 ? y + 1 : y, m, d };
}

export function daysInMonth(y: number, m: number): number {
  return daysFromCivil(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - daysFromCivil(y, m, 1);
}

export function parseIso(iso: string): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1 || mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  return { y, m: mo, d };
}

export function toIso(v: Ymd): string {
  return `${String(v.y).padStart(4, '0')}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;
}

export function addDays(iso: string, n: number): string {
  const v = parseIso(iso);
  if (!v) throw new Error('Fecha inválida');
  return toIso(civilFromDays(daysFromCivil(v.y, v.m, v.d) + n));
}

/** 0 = domingo ... 6 = sábado. */
export function weekdayOf(iso: string): number {
  const v = parseIso(iso);
  if (!v) throw new Error('Fecha inválida');
  const z = daysFromCivil(v.y, v.m, v.d);
  return (((z + 4) % 7) + 7) % 7;
}

export interface DateMention {
  /** Offsets en el texto normalizado. */
  start: number;
  end: number;
  date: string;
  warnings: Array<'future_date' | 'date_invalid'>;
}

const MONTHS: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8,
  septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};
const WEEKDAYS: Record<string, number> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
};
const MONTH_ALT = Object.keys(MONTHS).join('|');
const DAY_ALT = Object.keys(WEEKDAYS).join('|');

function finish(start: number, end: number, date: string, today: string, extra: DateMention['warnings'] = []): DateMention {
  const warnings = [...extra];
  if (date > today && !warnings.includes('future_date')) warnings.push('future_date');
  return { start, end, date, warnings };
}

function invalid(start: number, end: number, today: string): DateMention {
  return { start, end, date: today, warnings: ['date_invalid'] };
}

function wordsToInt(raw: string): number | null {
  if (/^\d{1,3}$/.test(raw)) return Number(raw);
  const words = raw.split(/\s+/);
  const r = parseNumberWords(words);
  return r && r.count === words.length ? r.value : null;
}

/** "el 5" sin mes: la ocurrencia más reciente de ese día que no sea futura. */
function resolveDayOnly(day: number, today: string): string | null {
  const t = parseIso(today);
  if (!t) return null;
  let y = t.y;
  let m = t.m;
  for (let n = 0; n < 12; n++) {
    if (day <= daysInMonth(y, m)) {
      const iso = toIso({ y, m, d: day });
      if (iso <= today) return iso;
    }
    m -= 1;
    if (m === 0) { m = 12; y -= 1; }
  }
  return null;
}

/**
 * Detecta menciones de fecha en el texto normalizado, relativas a `today`.
 * Soporta: hoy, ayer, anteayer, anoche, mañana, pasado mañana, "esta tarde/noche",
 * "hace N días/semanas", "el lunes" (el más reciente ya pasado), "el 5",
 * "el 5 de octubre" (con año opcional).
 */
export function extractDates(text: string, today: string): DateMention[] {
  const todayYmd = parseIso(today);
  if (!todayYmd) throw new Error('ctx.today debe ser YYYY-MM-DD válido');
  const cands: DateMention[] = [];

  const add = (m: RegExpMatchArray, build: (start: number, end: number) => DateMention | null): void => {
    const start = m.index ?? 0;
    const built = build(start, start + m[0].length);
    if (built) cands.push(built);
  };

  for (const m of text.matchAll(new RegExp(`\\b(?:el\\s+)?(\\d{1,2})\\s+de\\s+(${MONTH_ALT})(?:\\s+(?:de|del)\\s+(\\d{4}))?\\b`, 'g'))) {
    add(m, (s, e) => {
      const d = Number(m[1]);
      const mo = MONTHS[m[2] ?? ''] ?? 0;
      const y = m[3] ? Number(m[3]) : todayYmd.y;
      if (y < 1 || d < 1 || d > daysInMonth(y, mo)) return invalid(s, e, today);
      return finish(s, e, toIso({ y, m: mo, d }), today);
    });
  }

  for (const m of text.matchAll(new RegExp(`\\b(?:el\\s+)?(?:(?:este|ese|pasado)\\s+)?(${DAY_ALT})(?:\\s+pasado)?\\b`, 'g'))) {
    add(m, (s, e) => {
      // "Santo Domingo" es un lugar, no el día.
      if (m[1] === 'domingo' && /santo\s+$/.test(text.slice(0, s))) return null;
      const target = WEEKDAYS[m[1] ?? ''] ?? 0;
      let back = (weekdayOf(today) - target + 7) % 7;
      if (back === 0) back = 7;
      return finish(s, e, addDays(today, -back), today);
    });
  }

  for (const m of text.matchAll(/\bhace\s+([a-z0-9]+(?:\s+y\s+[a-z]+)?)\s+(dias?|semanas?)\b/g)) {
    add(m, (s, e) => {
      const n = wordsToInt(m[1] ?? '');
      if (n === null || n < 1 || n > 400) return null;
      const unit = (m[2] ?? '').startsWith('semana') ? 7 : 1;
      return finish(s, e, addDays(today, -n * unit), today);
    });
  }

  for (const m of text.matchAll(/\b(?:antes\s+de\s+ayer|anteayer)\b/g)) add(m, (s, e) => finish(s, e, addDays(today, -2), today));
  for (const m of text.matchAll(/\b(?:ayer|anoche)\b/g)) add(m, (s, e) => finish(s, e, addDays(today, -1), today));
  for (const m of text.matchAll(/\b(?:hoy|esta\s+(?:manana|tarde|noche))\b/g)) add(m, (s, e) => finish(s, e, today, today));

  for (const m of text.matchAll(/\b(pasado\s+manana|manana)\b/g)) {
    add(m, (s, e) => {
      const before = text.slice(0, s);
      // "esta mañana", "en la mañana", "de la mañana": parte del día, no "mañana" futuro.
      if (/(?:esta|la|de|en|por)\s+$/.test(before)) return finish(s, e, today, today);
      return finish(s, e, addDays(today, (m[1] ?? '').startsWith('pasado') ? 2 : 1), today);
    });
  }

  for (const m of text.matchAll(/\bel\s+(\d{1,2})\b(?![.,]\d)(?!\s*%)/g)) {
    add(m, (s, e) => {
      const day = Number(m[1]);
      if (day < 1 || day > 31) return null;
      const after = text.slice(e);
      if (/^\s*(?:de\b|por\b|pesos?\b|dolar|dollar|usd\b|dop\b|mil\b|millon|rd\$|us\$|\$)/.test(after)) return null;
      const iso = resolveDayOnly(day, today);
      return iso ? finish(s, e, iso, today) : invalid(s, e, today);
    });
  }

  // Sin solapes: gana el que empieza antes; a igual inicio, el más largo.
  cands.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: DateMention[] = [];
  let lastEnd = -1;
  for (const c of cands) {
    if (c.start >= lastEnd) {
      out.push(c);
      lastEnd = c.end;
    }
  }
  return out;
}
