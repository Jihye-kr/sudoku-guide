import type { Level } from '@/engine/types';
import { stageLevel } from './bank';

export type Progress = { learnCleared: Level[]; stageStars: Record<number, 1 | 2 | 3>; noticesSeen: Level[] };
export const EMPTY: Progress = { learnCleared: [], stageStars: {}, noticesSeen: [] };

const KEY = 'sudoku-guide:progress';
// 사파리 비공개 창 등에서는 localStorage 접근 자체가 throw할 수 있다.
const local = () => globalThis.localStorage;

export function loadProgress(storage?: Pick<Storage, 'getItem'>): Progress {
  try {
    const saved = JSON.parse((storage ?? local()).getItem(KEY) ?? 'null');
    return saved && typeof saved === 'object' ? { ...EMPTY, ...saved } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function saveProgress(p: Progress, storage?: Pick<Storage, 'setItem'>): void {
  try {
    (storage ?? local()).setItem(KEY, JSON.stringify(p));
  } catch {
    // 저장 실패는 무시한다. 진행도를 잃을 뿐 게임은 계속된다.
  }
}

export const recordStage = (p: Progress, n: number, stars: 1 | 2 | 3): Progress => ({
  ...p,
  stageStars: { ...p.stageStars, [n]: Math.max(stars, p.stageStars[n] ?? 0) as 1 | 2 | 3 },
});
const add = (xs: Level[], L: Level) => (xs.includes(L) ? xs : [...xs, L]);
export const recordLevel = (p: Progress, L: Level): Progress => ({ ...p, learnCleared: add(p.learnCleared, L) });
export const markNotice = (p: Progress, L: Level): Progress => ({ ...p, noticesSeen: add(p.noticesSeen, L) });

export const isStageOpen = (p: Progress, n: number) => n === 1 || p.stageStars[n - 1] !== undefined;
export const isLevelOpen = (p: Progress, L: Level) => L === 1 || p.learnCleared.includes((L - 1) as Level);

export function noticeFor(p: Progress, n: number): Level | null {
  const L = stageLevel(n);
  return p.learnCleared.includes(L) || p.noticesSeen.includes(L) ? null : L;
}

// 기록하기 전에 부른다.
export const isFirstStageClear = (p: Progress, n: number) => p.stageStars[n] === undefined;

export const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
