import { COLS, PEERS, ROWS, bits, popcount, sees, unitsOf } from '../board';
import type { Finder, Unit } from '../types';

// 두 줄(base)에서 숫자 d의 자리가 같은 두 교차줄(cover)에만 있으면, 교차줄의 나머지 칸에서 d를 지운다
function fish(bases: Unit[], covers: Unit[]): Finder {
  return (grid, cands) => {
    for (let digit = 1; digit <= 9; digit++) {
      const bit = 1 << digit;
      const pos = bases.map((b) => b.cells.map((c, i) => (!grid[c] && cands[c] & bit ? i : -1)).filter((i) => i >= 0));
      for (let a = 0; a < 9; a++) {
        if (pos[a].length !== 2) continue;
        for (let b = a + 1; b < 9; b++) {
          if (pos[b].length !== 2 || pos[b][0] !== pos[a][0] || pos[b][1] !== pos[a][1]) continue;
          const coverUnits = pos[a].map((i) => covers[i]);
          const corners = [bases[a], bases[b]].flatMap((u) => pos[a].map((i) => u.cells[i]));
          const eliminations = coverUnits
            .flatMap((u) => u.cells)
            .filter((c) => !corners.includes(c) && !grid[c] && cands[c] & bit)
            .map((cell) => ({ cell, digit }));
          if (eliminations.length)
            return { technique: 'x-wing', units: [bases[a], bases[b], ...coverUnits], cells: corners, eliminations };
        }
      }
    }
    return null;
  };
}
const rowFish = fish(ROWS, COLS);
const colFish = fish(COLS, ROWS);
export const xWing: Finder = (grid, cands) => rowFish(grid, cands) ?? colFish(grid, cands);

const sharedUnit = (a: number, b: number) => unitsOf(a).find((u) => u.cells.includes(b))!;

export const xyWing: Finder = (grid, cands) => {
  const bivalue = (c: number) => !grid[c] && popcount(cands[c]) === 2;
  for (let center = 0; center < 81; center++) {
    if (!bivalue(center)) continue;
    const [x, y] = bits(cands[center]);
    const wings = PEERS[center].filter(bivalue);
    for (const w1 of wings) {
      const m1 = cands[w1];
      if (!(m1 & (1 << x)) || m1 & (1 << y)) continue;
      const [z] = bits(m1 & ~(1 << x));
      for (const w2 of wings) {
        if (w2 === w1 || cands[w2] !== ((1 << y) | (1 << z))) continue;
        const eliminations = PEERS[w1]
          .filter((c) => c !== center && c !== w2 && sees(c, w2) && !grid[c] && cands[c] & (1 << z))
          .map((cell) => ({ cell, digit: z }));
        if (eliminations.length)
          return {
            technique: 'xy-wing',
            units: [sharedUnit(center, w1), sharedUnit(center, w2)],
            cells: [center, w1, w2],
            eliminations,
          };
      }
    }
  }
  return null;
};
