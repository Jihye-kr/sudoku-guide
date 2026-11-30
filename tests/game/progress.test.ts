import { expect, test } from 'vitest';
import {
  EMPTY, currentStageFor, isFirstStageClear, isLevelOpen, isStageOpen, loadProgress, markNotice, noticeFor, recordExample, recordLevel, recordStage, saveProgress, type Progress,
} from '@/game/progress';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test('저장 후 불러오기', () => {
  const s = mem();
  const p = recordStage(EMPTY, 1, 2);
  saveProgress(p, s);
  expect(loadProgress(s)).toEqual(p);
});
test('깨진 JSON·throw하는 저장소 → EMPTY', () => {
  expect(loadProgress({ getItem: () => '{oops' })).toEqual(EMPTY);
  expect(loadProgress({ getItem: () => { throw new Error('blocked'); } })).toEqual(EMPTY);
  expect(loadProgress({ getItem: () => 'null' })).toEqual(EMPTY);
  expect(() => saveProgress(EMPTY, { setItem: () => { throw new Error('quota'); } })).not.toThrow();
});
test('별은 더 좋은 기록만 남는다', () => expect(recordStage(recordStage(EMPTY, 5, 3), 5, 1).stageStars[5]).toBe(3));
test('잠금', () => {
  expect(isStageOpen(EMPTY, 1)).toBe(true);
  expect(isStageOpen(EMPTY, 2)).toBe(false);
  expect(isStageOpen(recordStage(EMPTY, 1, 1), 2)).toBe(true);
  expect(isLevelOpen(EMPTY, 2)).toBe(false);
  expect(isLevelOpen(recordLevel(EMPTY, 1), 2)).toBe(true);
});
test('안내는 레벨마다 한 번, 배운 레벨은 안내하지 않는다', () => {
  expect(noticeFor(EMPTY, 26)).toBe(3);
  expect(noticeFor(markNotice(EMPTY, 3), 27)).toBeNull();
  expect(noticeFor(recordLevel(EMPTY, 3), 26)).toBeNull();
});
test('같은 레벨을 두 번 기록해도 한 번만 남는다', () => expect(recordLevel(recordLevel(EMPTY, 1), 1).learnCleared).toEqual([1]));
test('첫 클리어', () => {
  expect(isFirstStageClear(EMPTY, 1)).toBe(true);
  expect(isFirstStageClear(recordStage(EMPTY, 1, 1), 1)).toBe(false);
});
test('저장된 진행도에 없는 필드가 있어도 EMPTY로 채운다', () =>
  expect(loadProgress({ getItem: () => '{"learnCleared":[1]}' })).toEqual({ ...EMPTY, learnCleared: [1] }));

test('필드 타입이 틀린 저장값은 그 필드만 EMPTY로 (I1)', () => {
  expect(loadProgress({ getItem: () => '{"stageStars":null,"learnCleared":"x","noticesSeen":5}' })).toEqual(EMPTY);
  expect(loadProgress({ getItem: () => '{"stageStars":{"1":7,"2":2,"x":3},"learnCleared":[1,9,"2"]}' })).toEqual({ ...EMPTY, stageStars: { 2: 2 }, learnCleared: [1] });
  expect(loadProgress({ getItem: () => '[1,2]' })).toEqual(EMPTY);
});
test('기본 저장소가 막히면 이번 접속 동안은 메모리에 남긴다 (M5)', () => {
  // vitest(node)에는 localStorage가 없어 기본 저장소 접근이 throw한다.
  const p = recordStage(EMPTY, 1, 3);
  saveProgress(p);
  expect(loadProgress()).toEqual(p);
});
test('지금 레벨·스테이지·별 합계', async () => {
  const { currentLevel, currentStage, totalStars } = await import('@/game/progress');
  expect(currentLevel(EMPTY)).toBe(1);
  expect(currentLevel({ ...EMPTY, learnCleared: [1, 2, 3, 4, 5, 6] })).toBeNull();
  const p = recordStage(recordStage(EMPTY, 1, 3), 2, 2);
  expect(currentStage(p)).toBe(3);
  expect(totalStars(p)).toBe(5);
});

test('비로그인은 LV.10까지만', () => {
  const p: Record<number, 1 | 2 | 3> = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 3]));
  expect(isStageOpen({ ...EMPTY, stageStars: p }, 11, false)).toBe(false);
  expect(isStageOpen({ ...EMPTY, stageStars: p }, 11, true)).toBe(true);
});

test('currentStageFor: 비로그인은 LV.10까지만 가리킨다', () => {
  const ten = { ...EMPTY, stageStars: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 1])) as Progress['stageStars'] };
  expect(currentStageFor(ten, false)).toBeNull();
  expect(currentStageFor(ten, true)).toBe(11);
  expect(currentStageFor(EMPTY, false)).toBe(1);
});

test('같이 풀기로 다음 레벨만 열린다', () => {
  const p = recordExample(EMPTY, 1);
  expect(isLevelOpen(p, 2)).toBe(true);
  expect(isLevelOpen(p, 3)).toBe(false);
  expect(p.learnCleared).toEqual([]);
  expect(recordExample(p, 1).examplesDone).toEqual([1]);
  expect(noticeFor(EMPTY, 5)).toBeNull(); // 레벨 1은 늘 열림 → LV.1–10 안내 없음
  expect(noticeFor(EMPTY, 26)).toBe(3); // 레벨 3 잠김 → 안내
  expect(noticeFor(recordExample(EMPTY, 2), 26)).toBeNull(); // 레벨 2 같이 풀기 → 레벨 3 열림
  expect(noticeFor(recordExample(EMPTY, 1), 26)).toBe(3); // 레벨 2만 열림 → LV.26(레벨 3)은 안내
});
test('저장값에 examplesDone이 없거나 깨져도 빈 배열', () => {
  expect(loadProgress({ getItem: () => '{"examplesDone":"x"}' }).examplesDone).toEqual([]);
  expect(loadProgress({ getItem: () => '{}' }).examplesDone).toEqual([]);
  expect(loadProgress({ getItem: () => '{"examplesDone":[2,9,"1"]}' }).examplesDone).toEqual([2]);
});
