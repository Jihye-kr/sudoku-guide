import { expect, test } from 'vitest';
import { TECHNIQUE_NAMES } from '@/engine/hint';
import { LEVEL_OF } from '@/engine/solver';
import { guidedExample, guidedSteps, LESSONS } from '@/content/lessons';
import { levelPuzzles } from '@/game/bank';

const LEVELS = [1, 2, 3, 4, 5, 6] as const;

test('모든 레벨에 설명이 있다', () => {
  for (const L of LEVELS) {
    expect(LESSONS[L].paragraphs.length).toBeGreaterThanOrEqual(2);
    expect(LESSONS[L].techniques.every((t) => LEVEL_OF[t] === L)).toBe(true);
  }
});

test('guidedSteps는 해당 레벨 기법의 확정으로 끝나고 각 걸음은 정답이다', () => {
  for (const L of LEVELS) {
    const p = levelPuzzles(L)[0];
    const steps = guidedSteps(p.puzzle, p.solution, L);
    expect(steps.length).toBeGreaterThan(0);
    for (const s of steps) expect(s.digit).toBe(Number(p.solution[s.cell]));
    const last = steps.at(-1)!;
    const used = last.steps.filter((st) => LEVEL_OF[st.technique] === L);
    expect(used.length).toBeGreaterThan(0);
    for (const st of used) expect(last.text).toContain(`[${TECHNIQUE_NAMES[st.technique]}]`);
  }
});

test('guidedExample은 마지막 3걸음만 남기고 앞을 채운다', () => {
  const p = levelPuzzles(6)[0];
  const all = guidedSteps(p.puzzle, p.solution, 6);
  const ex = guidedExample(p.puzzle, p.solution, 6);
  expect(ex.steps).toEqual(all.slice(-3));
  const filled = [...ex.start].filter((ch, i) => ch !== p.puzzle[i]).length;
  expect(filled).toBe(all.length - 3);
  for (const s of ex.steps) expect(ex.start[s.cell]).toBe('0');
});
