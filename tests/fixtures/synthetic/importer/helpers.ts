import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { Cell, HashFn } from '../../../../src/domain/importer';

/** SHA-256 de Node: vive solo en las pruebas; el módulo recibe la función inyectada. */
export const sha256: HashFn = (input) => createHash('sha256').update(input, 'utf8').digest('hex');

export function loadJson(name: string): { rows: Cell[][]; expected: Record<string, any> } {
  return JSON.parse(readFileSync(join(__dirname, name), 'utf8'));
}

/** Lector CSV mínimo para las pruebas (comillas dobles y comas dentro de comillas). */
export function parseCsv(text: string): Cell[][] {
  const rows: Cell[][] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line === '') {
      rows.push([]);
      continue;
    }
    const cells: string[] = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        cells.push(cur);
        cur = '';
      } else cur += ch;
    }
    cells.push(cur);
    rows.push(cells);
  }
  while (rows.length > 0 && (rows[rows.length - 1] as Cell[]).length === 0) rows.pop();
  return rows;
}

export function loadCsv(name: string): Cell[][] {
  return parseCsv(readFileSync(join(__dirname, name), 'utf8'));
}
