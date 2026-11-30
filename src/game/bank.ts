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

export const LEVEL_TITLES: Record<Level, string> = {
  1: '마지막 남은 칸',
  2: '숨은 싱글',
  3: '외톨이 후보',
  4: '짝·세쌍',
  5: '포인팅·박스-줄',
  6: 'X-윙·XY-윙',
};
