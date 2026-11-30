import bankJson from '../../data/bank.json';
import { shuffle, type Bank, type Puzzle } from '@/engine/generator';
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

// 배우기 예제: 레벨 1은 4×4, 그 외는 레벨 묶음의 첫 퍼즐
export const examplePuzzle = (L: Level): Puzzle => (L === 1 ? bank.mini[4][0] : bank.levels[L][0]);

// 연습 5문제(예제 제외). 레벨 1은 4×4, 4×4, 6×6, 6×6, 9×9 순서로 작은 판부터.
export function practiceSet(L: Level, rng: () => number): Puzzle[] {
  const pick = (ps: Puzzle[], n: number) => shuffle(ps.slice(1), rng).slice(0, n);
  if (L !== 1) return pick(bank.levels[L], 5);
  return [...pick(bank.mini[4], 2), ...pick(bank.mini[6], 2), ...pick(bank.levels[1], 1)];
}

export const LEVEL_TITLES: Record<Level, string> = {
  1: '마지막 남은 칸',
  2: '숨은 싱글',
  3: '외톨이 후보',
  4: '짝·세쌍',
  5: '포인팅·박스-줄',
  6: 'X-윙·XY-윙',
};
