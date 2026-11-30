import { BOXES, COLS, ROWS, boxOf, colOf, rowOf } from '../board';
import type { Finder, Step, TechniqueId, Unit } from '../types';

// from 유닛에서 숫자 d의 후보가 모두 to 유닛 하나 안에 있으면, to의 나머지 칸에서 d를 지운다
function intersect(technique: TechniqueId, froms: Unit[], targetOf: (cell: number) => Unit[]): Finder {
  return (grid, cands) => {
    for (const from of froms) {
      for (let digit = 1; digit <= 9; digit++) {
        const bit = 1 << digit;
        const spots = from.cells.filter((c) => !grid[c] && cands[c] & bit);
        if (spots.length < 2) continue;
        for (const to of targetOf(spots[0])) {
          if (!spots.every((c) => to.cells.includes(c))) continue;
          const eliminations = to.cells
            .filter((c) => !from.cells.includes(c) && !grid[c] && cands[c] & bit)
            .map((cell) => ({ cell, digit }));
          if (eliminations.length) return { technique, units: [from, to], cells: spots, eliminations } as Step;
        }
      }
    }
    return null;
  };
}

export const pointing = intersect('pointing', BOXES, (c) => [ROWS[rowOf(c)], COLS[colOf(c)]]);
export const boxLine = intersect('box-line', [...ROWS, ...COLS], (c) => [BOXES[boxOf(c)]]);
