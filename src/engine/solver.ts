import { applyStep, computeCandidates } from './board';
import { fullHouse, hiddenSingle, nakedSingle } from './techniques/singles';
import { hiddenPair, hiddenTriple, nakedPair, nakedTriple } from './techniques/subsets';
import { boxLine, pointing } from './techniques/intersections';
import { xWing, xyWing } from './techniques/advanced';
import type { Cands, Finder, Grid, Level, Step, TechniqueId } from './types';

export const TECHNIQUES: { id: TechniqueId; level: Level; find: Finder }[] = [
  { id: 'full-house', level: 1, find: fullHouse },
  { id: 'hidden-single', level: 2, find: hiddenSingle },
  { id: 'naked-single', level: 3, find: nakedSingle },
  { id: 'naked-pair', level: 4, find: nakedPair },
  { id: 'hidden-pair', level: 4, find: hiddenPair },
  { id: 'naked-triple', level: 4, find: nakedTriple },
  { id: 'hidden-triple', level: 4, find: hiddenTriple },
  { id: 'pointing', level: 5, find: pointing },
  { id: 'box-line', level: 5, find: boxLine },
  { id: 'x-wing', level: 6, find: xWing },
  { id: 'xy-wing', level: 6, find: xyWing },
];

export const LEVEL_OF = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.level])) as Record<TechniqueId, Level>;

export function nextStep(grid: Grid, cands: Cands): Step | null {
  for (const t of TECHNIQUES) {
    const step = t.find(grid, cands);
    if (step) return step;
  }
  return null;
}

export function solveLogically(grid: Grid, cands: Cands = computeCandidates(grid)): { steps: Step[]; solved: boolean; grid: Grid } {
  const steps: Step[] = [];
  let state = { grid, cands };
  for (;;) {
    if (state.grid.every((v) => v)) return { steps, solved: true, grid: state.grid };
    // 후보가 하나도 없는 빈칸 = 모순. 더 진행하지 않는다.
    if (state.grid.some((v, c) => !v && !state.cands[c])) return { steps, solved: false, grid: state.grid };
    const step = nextStep(state.grid, state.cands);
    if (!step) return { steps, solved: false, grid: state.grid };
    steps.push(step);
    state = applyStep(state.grid, state.cands, step);
  }
}

export function grade(puzzle: Grid): { level: Level; hardestCount: number } | null {
  const r = solveLogically(puzzle);
  if (!r.solved) return null;
  const levels = r.steps.map((s) => LEVEL_OF[s.technique]);
  const level = Math.max(1, ...levels) as Level;
  return { level, hardestCount: levels.filter((l) => l === level).length };
}
