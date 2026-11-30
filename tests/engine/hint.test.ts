import { parse, format } from '@/engine/board';
import { solveLogically } from '@/engine/solver';
import type { Bank } from '@/engine/generator';
import bankJson from '../../data/bank.json';
import { getHint, hintText, TECHNIQUE_NAMES } from '@/engine/hint';
import { SOLVED, blank } from './fixtures';

const SOL = parse(SOLVED);
const bank = bankJson as unknown as Bank;

test('다 푼 판', () => expect(getHint(SOL, SOL)).toEqual({ kind: 'solved' }));
test('오답 칸을 먼저 알려준다', () => {
  const g = parse(blank(SOLVED, [0, 1]));
  g[2] = 9; // 정답은 4
  expect(getHint(g, SOL)).toEqual({ kind: 'error', cells: [2] });
});
test('확정 단계로 끝난다', () => {
  const r = getHint(parse(blank(SOLVED, [0])), SOL);
  expect(r.kind).toBe('steps');
  if (r.kind === 'steps') expect(r.steps.at(-1)!.placement).toEqual({ cell: 0, digit: 5 });
});
test('문구', () => {
  const r = getHint(parse(blank(SOLVED, [0])), SOL);
  expect(hintText(r, 1)).toContain('1번째 줄');
  expect(hintText(r, 2)).toContain('마지막 남은 칸');
  expect(hintText(r, 3)).toContain('1행 1열은 5');
  expect(hintText({ kind: 'error', cells: [2] }, 1)).toContain('1행 3열');
  expect(hintText({ kind: 'solved' }, 1)).toContain('다 풀었어요');
});
test('모든 기법에 이름이 있다', () => expect(Object.keys(TECHNIQUE_NAMES)).toHaveLength(11));

test('제거 단계가 먼저 와도 힌트는 확정 하나로 끝나고, 앞 단계는 모두 제거다', () => {
  let sawMulti = false;
  for (const p of [...bank.levels[4], ...bank.levels[6]].slice(0, 30)) {
    const sol = parse(p.solution);
    let g = parse(p.puzzle);
    for (let guard = 0; guard < 81; guard++) {
      const r = getHint(g, sol);
      if (r.kind === 'solved') break;
      if (r.kind !== 'steps') throw new Error('오답 없는 판에서 error');
      expect(r.steps.at(-1)!.placement).toBeDefined();
      expect(r.steps.slice(0, -1).every((s) => !s.placement)).toBe(true);
      expect(hintText(r, 3).split('\n')).toHaveLength(r.steps.length);
      if (r.steps.length > 1) sawMulti = true;
      const { cell, digit } = r.steps.at(-1)!.placement!;
      g = [...g];
      g[cell] = digit;
    }
    expect(format(g)).toBe(p.solution);
  }
  expect(sawMulti).toBe(true);
});
test('레벨 6 퍼즐의 판정에는 x-wing 또는 xy-wing 단계가 있다', () => {
  const steps = solveLogically(parse(bank.levels[6][0].puzzle)).steps;
  expect(steps.some((s) => s.technique === 'x-wing' || s.technique === 'xy-wing')).toBe(true);
});

test('상자 안의 짝은 "같은 줄"이라고 말하지 않는다', () => {
  const box = { kind: 'box' as const, index: 4, cells: [30, 31, 32, 39, 40, 41, 48, 49, 50] };
  const t = hintText({ kind: 'steps', steps: [
    { technique: 'naked-pair', units: [box], cells: [30, 40], digits: [1, 2], eliminations: [{ cell: 31, digit: 1 }] },
    { technique: 'naked-single', units: [box], cells: [31], placement: { cell: 31, digit: 3 } },
  ] }, 3);
  expect(t).not.toContain('같은 줄');
  expect(t).toContain('1, 2');
});
test('숨은 짝 설명은 짝이 되는 숫자를 말한다', () => {
  const row = { kind: 'row' as const, index: 0, cells: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
  const t = hintText({ kind: 'steps', steps: [
    { technique: 'hidden-pair', units: [row], cells: [4, 5], digits: [8, 9], eliminations: [{ cell: 4, digit: 1 }] },
    { technique: 'naked-single', units: [row], cells: [4], placement: { cell: 4, digit: 8 } },
  ] }, 3);
  expect(t.split('\n')[0]).toContain('8, 9');
});
