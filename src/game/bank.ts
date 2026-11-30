import bankJson from '../../data/bank.json';
import type { Bank, Puzzle } from '@/engine/generator';
import type { Level } from '@/engine/types';

const bank = bankJson as unknown as Bank;

export const STAGE_COUNT = 100;

export const stageLevel = (n: number): Level =>
  n <= 10 ? 1 : n <= 25 ? 2 : n <= 40 ? 3 : n <= 60 ? 4 : n <= 80 ? 5 : 6;

export function stagePuzzle(n: number): Puzzle {
  if (!Number.isInteger(n) || n < 1 || n > STAGE_COUNT) throw new Error(`없는 스테이지: ${n}`);
  return bank.stages[n - 1];
}

export const levelPuzzles = (L: Level): Puzzle[] => bank.levels[L];
