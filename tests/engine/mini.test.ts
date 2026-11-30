import { expect, test } from 'vitest';
import { mulberry32 } from '../../src/engine/generator';
import { geometry, makeMiniPuzzle, miniHint, miniHintText, parseMini, solvesByFullHouse } from '../../src/engine/mini';

test('기하: 4×4 상자 2×2, 6×6 상자 2행 3열', () => {
  expect(geometry(4).units.filter((u) => u.kind === 'box').map((u) => u.cells)[1]).toEqual([2, 3, 6, 7]);
  expect(geometry(6).units.filter((u) => u.kind === 'box').map((u) => u.cells)[1]).toEqual([3, 4, 5, 9, 10, 11]);
  expect(geometry(4).peers[0].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 8, 12]);
});
test('생성: 빈칸 수, 마지막 남은 칸만으로 풀림, 정답과 일치, 시드 고정', () => {
  for (const [size, blanks] of [[4, 2], [4, 6], [6, 6], [6, 12]] as const) {
    const a = makeMiniPuzzle(size, blanks, mulberry32(7));
    expect([...a.puzzle].filter((c) => c === '0')).toHaveLength(blanks);
    expect(solvesByFullHouse(parseMini(a.puzzle, size), geometry(size))).toBe(true);
    expect(a).toEqual(makeMiniPuzzle(size, blanks, mulberry32(7)));
  }
});
test('힌트 문구: 상자 이름', () => {
  const geo = geometry(4);
  const sol = parseMini('1234341221434321', 4);
  const g = [...sol]; g[0] = 0;  // 왼쪽 위 상자·1행·1열 모두 빈칸 하나
  const r = miniHint(g, sol, geo);
  expect(miniHintText(r, 3, geo)).toContain('1행 1열은 1');
  const g6 = parseMini('123456456123231564564231312645645312', 6); g6[14] = 0;  // 3행 3열
  expect(miniHintText(miniHint(g6, parseMini('123456456123231564564231312645645312', 6), geometry(6)), 1, geometry(6))).toMatch(/왼쪽 가운데 상자|3행|3열/);
});
test('오답이 있으면 error', () => {
  const sol = parseMini('1234341221434321', 4); const g = [...sol]; g[0] = 2;
  expect(miniHint(g, sol, geometry(4))).toEqual({ kind: 'error', cells: [0] });
});
