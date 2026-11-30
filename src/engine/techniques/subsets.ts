import { UNITS, bits, popcount } from '../board';
import type { CellDigit, Finder, TechniqueId } from '../types';

function combos<T>(items: T[], n: number): T[][] {
  if (n === 0) return [[]];
  return items.flatMap((x, i) => combos(items.slice(i + 1), n - 1).map((rest) => [x, ...rest]));
}

// 한 유닛에서 N칸의 후보 합집합이 N개 → 같은 유닛 다른 칸에서 그 숫자들을 지운다
const naked = (n: number, technique: TechniqueId): Finder => (grid, cands) => {
  for (const unit of UNITS) {
    const empty = unit.cells.filter((c) => !grid[c]);
    const pool = empty.filter((c) => popcount(cands[c]) >= 2 && popcount(cands[c]) <= n);
    for (const cells of combos(pool, n)) {
      const union = cells.reduce((m, c) => m | cands[c], 0);
      if (popcount(union) !== n) continue;
      const eliminations: CellDigit[] = [];
      for (const c of empty) {
        if (cells.includes(c)) continue;
        for (const digit of bits(cands[c] & union)) eliminations.push({ cell: c, digit });
      }
      if (eliminations.length) return { technique, units: [unit], cells, digits: bits(union), eliminations };
    }
  }
  return null;
};

// 한 유닛에서 N개 숫자가 정확히 N칸에만 나옴 → 그 칸들의 다른 후보를 지운다
const hidden = (n: number, technique: TechniqueId): Finder => (grid, cands) => {
  for (const unit of UNITS) {
    const empty = unit.cells.filter((c) => !grid[c]);
    const spotsOf = (d: number) => empty.filter((c) => cands[c] & (1 << d));
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => spotsOf(d).length >= 2 && spotsOf(d).length <= n);
    for (const ds of combos(digits, n)) {
      const cells = [...new Set(ds.flatMap(spotsOf))].sort((a, b) => a - b);
      if (cells.length !== n) continue;
      const keep = ds.reduce((m, d) => m | (1 << d), 0);
      const eliminations: CellDigit[] = [];
      for (const c of cells) for (const digit of bits(cands[c] & ~keep)) eliminations.push({ cell: c, digit });
      if (eliminations.length) return { technique, units: [unit], cells, digits: ds, eliminations };
    }
  }
  return null;
};

export const nakedPair = naked(2, 'naked-pair');
export const hiddenPair = hidden(2, 'hidden-pair');
export const nakedTriple = naked(3, 'naked-triple');
export const hiddenTriple = hidden(3, 'hidden-triple');
