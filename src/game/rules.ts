import { PEERS, computeCandidates, parse } from '@/engine/board';
import { getHint, hintText, type HintResult } from '@/engine/hint';
import { geometry, miniCandidates, miniHint, miniHintText, parseMini, type MiniSize } from '@/engine/mini';
import type { Grid } from '@/engine/types';

export type Size = 4 | 6 | 9;
export type Rules = {
  size: Size; cells: number; boxRows: number; boxCols: number;
  peers: number[][]; parse(s: string): Grid; candidates(g: Grid): number[];
  hint(grid: Grid, solution: Grid): HintResult; hintText(r: HintResult, stage: 1 | 2 | 3): string;
};

export function sizeOf(puzzle: string | Grid): Size {
  const n = puzzle.length;
  if (n === 16) return 4;
  if (n === 36) return 6;
  if (n === 81) return 9;
  throw new Error(`지원하지 않는 판 길이: ${n}`);
}

const NINE: Rules = {
  size: 9, cells: 81, boxRows: 3, boxCols: 3, peers: PEERS,
  parse, candidates: computeCandidates, hint: getHint, hintText,
};
const mini = (size: MiniSize): Rules => {
  const geo = geometry(size);
  return {
    size, cells: size * size, boxRows: geo.boxRows, boxCols: geo.boxCols, peers: geo.peers,
    parse: (s) => parseMini(s, size), candidates: (g) => miniCandidates(g, geo),
    hint: (g, sol) => miniHint(g, sol, geo), hintText: (r, stage) => miniHintText(r, stage, geo),
  };
};
const BY_SIZE: Record<Size, Rules> = { 4: mini(4), 6: mini(6), 9: NINE };

export const rulesFor = (puzzle: string | Grid): Rules => BY_SIZE[sizeOf(puzzle)];
