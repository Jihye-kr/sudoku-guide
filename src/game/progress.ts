import type { Level } from '@/engine/types';
import { STAGE_COUNT, stageLevel } from './bank';

// examplesDone: ② 같이 풀기를 마친 레벨(다음 레벨이 열린다). learnCleared: 연습 5개 통과.
export type Progress = { learnCleared: Level[]; examplesDone: Level[]; stageStars: Record<number, 1 | 2 | 3>; noticesSeen: Level[] };
export const EMPTY: Progress = { learnCleared: [], examplesDone: [], stageStars: {}, noticesSeen: [] };

const KEY = 'sudoku-guide:progress';
// 사파리 비공개 창 등에서는 localStorage 접근 자체가 throw할 수 있다.
const local = () => globalThis.localStorage;

const isLevel = (x: unknown): x is Level => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 6;
const levels = (x: unknown): Level[] => (Array.isArray(x) ? [...new Set(x.filter(isLevel))] : []);
function stars(x: unknown): Progress['stageStars'] {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {};
  const out: Progress['stageStars'] = {};
  for (const [k, v] of Object.entries(x)) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= STAGE_COUNT && (v === 1 || v === 2 || v === 3)) out[n] = v;
  }
  return out;
}

// 기본 저장소(localStorage)에 쓰지 못하면 이번 접속 동안은 여기에 남긴다.
let memory: Progress | null = null;

export function loadProgress(storage?: Pick<Storage, 'getItem'>): Progress {
  if (!storage && memory) return memory;
  try {
    const saved = JSON.parse((storage ?? local()).getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return EMPTY;
    // 필드마다 타입을 확인한다. 깨진 필드는 비운다.
    return { learnCleared: levels(saved.learnCleared), examplesDone: levels(saved.examplesDone), stageStars: stars(saved.stageStars), noticesSeen: levels(saved.noticesSeen) };
  } catch {
    return EMPTY;
  }
}

export function saveProgress(p: Progress, storage?: Pick<Storage, 'setItem'>): void {
  try {
    (storage ?? local()).setItem(KEY, JSON.stringify(p));
  } catch {
    // 저장 실패는 게임을 멈추지 않는다. 기본 저장소라면 메모리에라도 남긴다.
    if (!storage) memory = p;
  }
}

export const recordStage = (p: Progress, n: number, stars: 1 | 2 | 3): Progress => ({
  ...p,
  stageStars: { ...p.stageStars, [n]: Math.max(stars, p.stageStars[n] ?? 0) as 1 | 2 | 3 },
});
const add = (xs: Level[], L: Level) => (xs.includes(L) ? xs : [...xs, L]);
export const recordLevel = (p: Progress, L: Level): Progress => ({ ...p, learnCleared: add(p.learnCleared, L) });
export const recordExample = (p: Progress, L: Level): Progress => ({ ...p, examplesDone: add(p.examplesDone, L) });
export const markNotice = (p: Progress, L: Level): Progress => ({ ...p, noticesSeen: add(p.noticesSeen, L) });

export const GUEST_STAGE_LIMIT = 10;
export const isStageOpen = (p: Progress, n: number, signedIn = true) =>
  (signedIn || n <= GUEST_STAGE_LIMIT) && (n === 1 || p.stageStars[n - 1] !== undefined);
export const isLevelOpen = (p: Progress, L: Level) =>
  L === 1 || p.learnCleared.includes((L - 1) as Level) || p.examplesDone.includes((L - 1) as Level);

export function noticeFor(p: Progress, n: number): Level | null {
  const L = stageLevel(n);
  // 그 레벨이 열려 있으면(연습을 다 안 했어도) 안내하지 않는다
  return isLevelOpen(p, L) || p.learnCleared.includes(L) || p.noticesSeen.includes(L) ? null : L;
}

// 기록하기 전에 부른다.
export const isFirstStageClear = (p: Progress, n: number) => p.stageStars[n] === undefined;

export const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

// 지금 배울 레벨(모두 통과했으면 null), 지금 도전할 스테이지(모두 깼으면 null), 별 합계.
// 지금 배울 레벨 = 열린 레벨 중 통과하지 않은 가장 낮은 레벨. 그 아래가 모두 통과라 늘 열려 있다.
export const currentLevel = (p: Progress): Level | null => ([1, 2, 3, 4, 5, 6] as Level[]).find((L) => !p.learnCleared.includes(L)) ?? null;
export function currentStage(p: Progress): number | null {
  for (let n = 1; n <= STAGE_COUNT; n++) if (p.stageStars[n] === undefined) return n;
  return null;
}
export const totalStars = (p: Progress) => Object.values(p.stageStars).reduce((a, b) => a + b, 0);
// 비로그인은 LV.10을 넘는 스테이지를 가리키지 않는다(null이면 "다 했어요" 또는 로그인 안내).
export const currentStageFor = (p: Progress, signedIn: boolean): number | null => {
  const n = currentStage(p);
  return n !== null && !signedIn && n > GUEST_STAGE_LIMIT ? null : n;
};
