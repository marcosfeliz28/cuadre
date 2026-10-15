import * as fs from 'fs';
import * as path from 'path';
import { parseNaturalInput } from '../src/domain/parser';
import type { ParsedItem, ParserCategory } from '../src/domain/parser';
import type { Flow } from '../src/domain/types';

const DIR = path.join(__dirname, 'fixtures/synthetic/parser');

interface ExpectedItem {
  flow?: Flow;
  flowReason?: 'verbo' | 'pestaña activa';
  amountMinor?: number;
  currency?: 'DOP' | 'USD';
  date?: string;
  isRefund?: boolean;
  /** id de la categoría candidata en primer lugar; null = sin candidatos. */
  categoryId?: string | null;
  unmatchedConcept?: string | null;
  description?: string;
  /** Códigos de aviso exactos (orden indiferente). */
  warnings?: string[];
}
interface Case {
  input: string;
  activeFlow: Flow;
  today: string;
  expected: { items: ExpectedItem[]; warnings?: string[] };
}

const categories = JSON.parse(fs.readFileSync(path.join(DIR, 'categories.json'), 'utf8')) as ParserCategory[];
const cases = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8')) as Case[];

const sorted = (xs: string[]): string[] => [...xs].sort();

function check(item: ParsedItem, exp: ExpectedItem): void {
  if (exp.flow !== undefined) expect(item.flow).toBe(exp.flow);
  if (exp.flowReason !== undefined) expect(item.flowReason).toBe(exp.flowReason);
  if (exp.amountMinor !== undefined) expect(item.amountMinor).toBe(exp.amountMinor);
  if (exp.currency !== undefined) expect(item.currency).toBe(exp.currency);
  if (exp.date !== undefined) expect(item.date).toBe(exp.date);
  if (exp.isRefund !== undefined) expect(item.isRefund).toBe(exp.isRefund);
  if (exp.categoryId !== undefined) expect(item.categoryCandidates[0]?.categoryId ?? null).toBe(exp.categoryId);
  if (exp.unmatchedConcept !== undefined) expect(item.unmatchedConcept).toBe(exp.unmatchedConcept);
  if (exp.description !== undefined) expect(item.description).toBe(exp.description);
  if (exp.warnings !== undefined) expect(sorted(item.warnings.map((w) => w.code))).toEqual(sorted(exp.warnings));
}

describe('parser: casos de fixtures (tests/fixtures/synthetic/parser/cases.json)', () => {
  test('hay casos y todos tienen el formato correcto', () => {
    expect(cases.length).toBeGreaterThanOrEqual(15);
    for (const c of cases) {
      expect(typeof c.input).toBe('string');
      expect(['expense', 'income']).toContain(c.activeFlow);
      expect(c.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Array.isArray(c.expected.items)).toBe(true);
    }
  });

  test.each(cases.map((c, i) => [`#${i + 1} ${c.input}`, c] as const))('%s', (_name, c) => {
    const result = parseNaturalInput(c.input, { today: c.today, activeFlow: c.activeFlow, categories });
    expect(result.items).toHaveLength(c.expected.items.length);
    c.expected.items.forEach((exp, i) => check(result.items[i] as ParsedItem, exp));
    if (c.expected.warnings !== undefined) {
      expect(sorted(result.warnings.map((w) => w.code))).toEqual(sorted(c.expected.warnings));
    }
  });
});
