import { PEERS } from './board';
import { grade } from './solver';
import type { Grid, Level } from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 완성판 생성에만 백트래킹을 쓴다 (힌트·판정에는 쓰지 않는다)
export function generateSolution(rng: () => number): Grid {
  const g: Grid = Array(81).fill(0);
  const fill = (cell: number): boolean => {
    if (cell === 81) return true;
    for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)) {
      if (PEERS[cell].some((p) => g[p] === d)) continue;
      g[cell] = d;
      if (fill(cell + 1)) return true;
    }
    g[cell] = 0;
    return false;
  };
  fill(0);
  return g;
}

// 칸을 무작위 순서로 지우되, 지운 뒤 기법(maxLevel 이하)으로 풀리지 않으면 되돌린다.
// 기법만으로 풀리면 해는 하나뿐이다.
export function makePuzzle(solution: Grid, maxLevel: Level, rng: () => number): Grid {
  const p = [...solution];
  for (const cell of shuffle([...Array(81).keys()], rng)) {
    const keep = p[cell];
    p[cell] = 0;
    const g = grade(p);
    if (!g || g.level > maxLevel) p[cell] = keep;
  }
  return p;
}

// size가 없으면 9×9
export type Puzzle = { id: string; puzzle: string; solution: string; level: Level; hardestCount: number; clues: number; size?: 4 | 6 };
export type Bank = { version: 2; seed: number; levels: Record<Level, Puzzle[]>; stages: Puzzle[]; mini: { 4: Puzzle[]; 6: Puzzle[] } };
