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
test('힌트 문구: 상자 이름 (4×4)', () => {
  const geo = geometry(4);
  const sol = parseMini('1234341221434321', 4);
  const g = [...sol];
  for (const c of [2, 3, 6, 7, 8, 9, 12, 13, 15]) g[c] = 0; // 행·열은 모두 빈칸 2개 이상, 오른쪽 아래 상자만 빈칸 하나
  const r = miniHint(g, sol, geo);
  expect(miniHintText(r, 1, geo)).toBe('오른쪽 아래 상자를 보세요.');
  expect(miniHintText(r, 2, geo)).toBe("'마지막 남은 칸' 기법을 써보세요.");
  expect(miniHintText(r, 3, geo)).toBe('오른쪽 아래 상자에 빈칸이 하나만 남았어요 → 4행 4열은 1');
  const g1 = [...sol]; g1[0] = 0;
  expect(miniHintText(miniHint(g1, sol, geo), 3, geo)).toBe('1행에 빈칸이 하나만 남았어요 → 1행 1열은 1');
});
test('힌트 문구: 상자 이름 (6×6)', () => {
  const geo = geometry(6);
  const sol = parseMini('123456456123231564564231312645645312', 6);
  const g = [...sol];
  for (const c of [2, 3, 8, 9, 14, 15]) g[c] = 0; // 행·열 빈칸 2개 이상, 상자 2(왼쪽 가운데)가 먼저 빈칸 하나
  const r = miniHint(g, sol, geo);
  expect(miniHintText(r, 1, geo)).toBe('왼쪽 가운데 상자를 보세요.');
  expect(miniHintText(r, 2, geo)).toBe("'마지막 남은 칸' 기법을 써보세요.");
  expect(miniHintText(r, 3, geo)).toBe('왼쪽 가운데 상자에 빈칸이 하나만 남았어요 → 3행 3열은 1');
});
test('길이가 틀리면 throw, 다 풀면 solved', () => {
  expect(() => parseMini('123', 4)).toThrow();
  const sol = parseMini('1234341221434321', 4);
  expect(miniHint(sol, sol, geometry(4))).toEqual({ kind: 'solved' });
});
test('오답이 있으면 error', () => {
  const sol = parseMini('1234341221434321', 4); const g = [...sol]; g[0] = 2;
  expect(miniHint(g, sol, geometry(4))).toEqual({ kind: 'error', cells: [0] });
});
