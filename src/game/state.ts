import type { HintResult } from '@/engine/hint';
import { rulesFor, type Size } from './rules';
import type { Grid } from '@/engine/types';

export type HintView = HintResult | { kind: 'unavailable' };
export type GameState = {
  size: Size;
  puzzle: Grid;
  solution: Grid;
  grid: Grid;
  notes: number[]; // 칸마다 메모 비트마스크 (비트 d = 숫자 d)
  selected: number | null;
  memoMode: boolean;
  autoCands: boolean;
  mistakes: number;
  hintsUsed: number;
  hintLimit: number | null; // null = 무제한
  hint: HintView | null;
  hintStage: 0 | 1 | 2 | 3;
  history: { grid: Grid; notes: number[] }[];
  done: boolean;
};
export type Action =
  | { type: 'select'; cell: number }
  | { type: 'input'; digit: number }
  | { type: 'erase' }
  | { type: 'toggleMemo' }
  | { type: 'toggleAuto' }
  | { type: 'undo' }
  | { type: 'hint' };

export function initGame(puzzle: string, solution: string, hintLimit: number | null): GameState {
  const r = rulesFor(puzzle);
  const p = r.parse(puzzle);
  return {
    size: r.size, puzzle: p, solution: r.parse(solution), grid: [...p], notes: Array(r.cells).fill(0),
    selected: null, memoMode: false, autoCands: false,
    mistakes: 0, hintsUsed: 0, hintLimit, hint: null, hintStage: 0, history: [], done: false,
  };
}

export const isGiven = (s: GameState, cell: number) => s.puzzle[cell] !== 0;
export const isWrong = (s: GameState, cell: number) => s.grid[cell] !== 0 && s.grid[cell] !== s.solution[cell];

export function canHint(s: GameState): boolean {
  if (s.done) return false;
  if (s.hintLimit !== null && s.hintsUsed >= s.hintLimit) return false;
  return !(s.hint && (s.hint.kind !== 'steps' || s.hintStage === 3));
}

export const stars = (s: GameState): 1 | 2 | 3 => (s.mistakes ? 1 : s.hintsUsed ? 2 : 3);

const snapshot = (s: GameState) => [...s.history, { grid: s.grid, notes: s.notes }];

export function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'select':
      return { ...s, selected: a.cell };
    case 'toggleMemo':
      return { ...s, memoMode: !s.memoMode };
    case 'toggleAuto':
      return { ...s, autoCands: !s.autoCands };
    case 'input': {
      const c = s.selected;
      if (c === null || s.done || isGiven(s, c) || a.digit < 1 || a.digit > s.size) return s;
      const notes = [...s.notes];
      if (s.memoMode) {
        if (s.grid[c]) return s;
        notes[c] ^= 1 << a.digit;
        return { ...s, notes, history: snapshot(s) };
      }
      const grid = [...s.grid];
      grid[c] = a.digit;
      notes[c] = 0;
      const correct = a.digit === s.solution[c];
      if (correct) for (const p of rulesFor(s.puzzle).peers[c]) notes[p] &= ~(1 << a.digit);
      return {
        ...s, grid, notes, history: snapshot(s),
        mistakes: s.mistakes + (correct ? 0 : 1),
        hint: null, hintStage: 0,
        done: grid.every((v, i) => v === s.solution[i]),
      };
    }
    case 'erase': {
      const c = s.selected;
      if (c === null || s.done || isGiven(s, c) || (!s.grid[c] && !s.notes[c])) return s;
      const grid = [...s.grid];
      const notes = [...s.notes];
      grid[c] = 0;
      notes[c] = 0;
      return { ...s, grid, notes, history: snapshot(s), hint: null, hintStage: 0 };
    }
    case 'undo': {
      if (s.done || !s.history.length) return s;
      const prev = s.history[s.history.length - 1];
      return { ...s, grid: prev.grid, notes: prev.notes, history: s.history.slice(0, -1), hint: null, hintStage: 0 };
    }
    case 'hint': {
      if (!canHint(s)) return s;
      if (s.hintStage === 0) {
        let hint: HintView;
        try {
          hint = rulesFor(s.puzzle).hint(s.grid, s.solution);
        } catch {
          hint = { kind: 'unavailable' };
        }
        return { ...s, hint, hintStage: 1, hintsUsed: s.hintsUsed + 1 };
      }
      return { ...s, hintStage: (s.hintStage + 1) as 2 | 3, hintsUsed: s.hintsUsed + 1 };
    }
  }
}
