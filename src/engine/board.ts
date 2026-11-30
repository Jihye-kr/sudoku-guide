import type { Cands, Grid, Step, Unit } from './types';

const range9 = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export const ROWS: Unit[] = range9.map((i) => ({ kind: 'row', index: i, cells: range9.map((c) => i * 9 + c) }));
export const COLS: Unit[] = range9.map((i) => ({ kind: 'col', index: i, cells: range9.map((r) => r * 9 + i) }));
export const BOXES: Unit[] = range9.map((i) => {
  const r0 = Math.floor(i / 3) * 3;
  const c0 = (i % 3) * 3;
  return { kind: 'box', index: i, cells: range9.map((k) => (r0 + Math.floor(k / 3)) * 9 + c0 + (k % 3)) };
});
export const UNITS: Unit[] = [...ROWS, ...COLS, ...BOXES];

export const rowOf = (cell: number) => Math.floor(cell / 9);
export const colOf = (cell: number) => cell % 9;
export const boxOf = (cell: number) => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);
export const unitsOf = (cell: number): Unit[] => [ROWS[rowOf(cell)], COLS[colOf(cell)], BOXES[boxOf(cell)]];

export const PEERS: number[][] = Array.from({ length: 81 }, (_, cell) => {
  const set = new Set(unitsOf(cell).flatMap((u) => u.cells));
  set.delete(cell);
  return [...set].sort((a, b) => a - b);
});
export const sees = (a: number, b: number) => a !== b && PEERS[a].includes(b);

export const bits = (m: number): number[] => range9.map((i) => i + 1).filter((d) => m & (1 << d));
export const popcount = (m: number): number => bits(m).length;

export function parse(s: string): Grid {
  if (s.length !== 81 || !/^[0-9.]+$/.test(s)) throw new Error(`잘못된 퍼즐 문자열: ${s}`);
  return s.split('').map((ch) => (ch === '.' ? 0 : Number(ch)));
}

export const format = (g: Grid): string => g.join('');

export function computeCandidates(g: Grid): Cands {
  return g.map((v, cell) => {
    if (v) return 0;
    let m = 0b1111111110;
    for (const p of PEERS[cell]) if (g[p]) m &= ~(1 << g[p]);
    return m;
  });
}

export function applyStep(g: Grid, c: Cands, s: Step): { grid: Grid; cands: Cands } {
  const grid = [...g];
  const cands = [...c];
  if (s.placement) {
    const { cell, digit } = s.placement;
    grid[cell] = digit;
    cands[cell] = 0;
    for (const p of PEERS[cell]) cands[p] &= ~(1 << digit);
  }
  for (const { cell, digit } of s.eliminations ?? []) cands[cell] &= ~(1 << digit);
  return { grid, cands };
}
