import { UNITS, bits, unitsOf } from '../board';
import type { Finder } from '../types';

export const fullHouse: Finder = (grid, cands) => {
  for (const unit of UNITS) {
    const empty = unit.cells.filter((c) => !grid[c]);
    if (empty.length !== 1) continue;
    const [digit] = bits(cands[empty[0]]);
    if (digit === undefined) continue;
    return { technique: 'full-house', units: [unit], cells: empty, placement: { cell: empty[0], digit } };
  }
  return null;
};

export const hiddenSingle: Finder = (grid, cands) => {
  for (const unit of UNITS) {
    for (let digit = 1; digit <= 9; digit++) {
      const spots = unit.cells.filter((c) => !grid[c] && cands[c] & (1 << digit));
      if (spots.length !== 1) continue;
      return { technique: 'hidden-single', units: [unit], cells: spots, placement: { cell: spots[0], digit } };
    }
  }
  return null;
};

export const nakedSingle: Finder = (grid, cands) => {
  for (let cell = 0; cell < 81; cell++) {
    if (grid[cell]) continue;
    const ds = bits(cands[cell]);
    if (ds.length !== 1) continue;
    return { technique: 'naked-single', units: unitsOf(cell), cells: [cell], placement: { cell, digit: ds[0] } };
  }
  return null;
};
