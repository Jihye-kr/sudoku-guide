import { parse } from '@/engine/board';
import { getHint, hintText, TECHNIQUE_NAMES } from '@/engine/hint';
import { SOLVED, blank } from './fixtures';

const SOL = parse(SOLVED);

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
