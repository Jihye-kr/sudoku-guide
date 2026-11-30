// 문제 은행 생성: npm run bank → data/bank.json
// 시드가 고정이라 다시 실행해도 같은 결과가 나온다. 스테이지가 배포 사이에 바뀌면 진행도가 깨진다.
// v1 생성(SEED)은 순서까지 그대로 두고, v2에서 바꾸는 부분(S1–S6, mini, S11–S25, levels[2])만
// 별도 시드(SEED2)로 만들어 덮어쓴다. 그래야 나머지 퍼즐이 v1과 한 글자도 다르지 않다.
import { writeFileSync } from 'node:fs';
import { format } from '../src/engine/board';
import { grade } from '../src/engine/solver';
import { makeMiniPuzzle, type MiniSize } from '../src/engine/mini';
import { generateSolution, makePuzzle, mulberry32, shuffle, type Bank, type Puzzle } from '../src/engine/generator';
import type { Level } from '../src/engine/types';

const SEED = 20261130;
const SEED2 = 20261201;
const PRACTICE = 50;
const STAGES: Record<Level, number> = { 1: 10, 2: 15, 3: 15, 4: 20, 5: 20, 6: 20 };

const rng = mulberry32(SEED);
const seen = new Set<string>();
const bank: Bank = { version: 2, seed: SEED, levels: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, stages: [], mini: { 4: [], 6: [] } };

for (const L of [1, 2, 3, 4, 5, 6] as Level[]) {
  const need = PRACTICE + STAGES[L];
  const found: Omit<Puzzle, 'id'>[] = [];
  let tries = 0;
  const t0 = Date.now();
  while (found.length < need) {
    tries++;
    const solution = generateSolution(rng);
    const p = makePuzzle(solution, L, rng);
    const g = grade(p)!;
    const puzzle = format(p);
    if (g.level !== L || seen.has(puzzle)) continue;
    seen.add(puzzle);
    found.push({ puzzle, solution: format(solution), level: L, hardestCount: g.hardestCount, clues: p.filter((v) => v).length });
  }
  // 레벨 1(마지막 남은 칸만)은 빈칸 수가 곧 난이도다. 생성기는 늘 최대(약 21칸)까지 지우므로,
  // 정답 숫자를 다시 채워 빈칸 3, 5, … 21칸으로 곡선을 만든다. 숫자를 더해도 레벨 1로 풀린다.
  if (L === 1) found.slice(0, STAGES[1]).forEach((f, i) => {
    const p = f.puzzle.split('').map(Number);
    const blanks = shuffle(p.flatMap((v, c) => (v ? [] : [c])), rng);
    for (const c of blanks.slice(0, Math.max(0, blanks.length - (3 + 2 * i)))) p[c] = Number(f.solution[c]);
    const g = grade(p)!;
    Object.assign(f, { puzzle: format(p), hardestCount: g.hardestCount, clues: p.filter((v) => v).length });
  });
  const stages = found
    .slice(0, STAGES[L])
    .sort((a, b) => a.hardestCount - b.hardestCount || b.clues - a.clues);
  bank.stages.push(...stages.map((p) => ({ id: '', ...p })));
  bank.levels[L] = found.slice(STAGES[L]).map((p, i) => ({ id: `L${L}-${i + 1}`, ...p }));
  console.log(`레벨 ${L}: ${need}개 (시도 ${tries}회, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
}

// ---- v2: SEED2로 만드는 부분 ----
const rng2 = mulberry32(SEED2);
const v1Removed = new Set([...bank.stages.slice(0, 6), ...bank.stages.slice(10, 25), ...bank.levels[2]].map((p) => p.puzzle));
for (const p of v1Removed) seen.delete(p);

function mini(size: MiniSize, blanks: number): Omit<Puzzle, 'id'> {
  for (;;) {
    const { puzzle, solution } = makeMiniPuzzle(size, blanks, rng2);
    if (seen.has(puzzle)) continue;
    seen.add(puzzle);
    return { puzzle, solution, level: 1, hardestCount: blanks, clues: size * size - blanks, size };
  }
}

// 완성판에서 칸을 하나씩 비우되 레벨 2를 넘으면 되돌린다. 주어진 숫자가 target일 때 레벨 2면 채택.
function level2(target: number): Omit<Puzzle, 'id'> {
  for (;;) {
    const solution = generateSolution(rng2);
    const p = [...solution];
    let clues = 81;
    for (const cell of shuffle([...Array(81).keys()], rng2)) {
      if (clues === target) break;
      p[cell] = 0;
      const g = grade(p);
      if (!g || g.level > 2) p[cell] = solution[cell];
      else clues--;
    }
    const g = grade(p)!;
    const puzzle = format(p);
    if (clues !== target || g.level !== 2 || seen.has(puzzle)) continue;
    seen.add(puzzle);
    return { puzzle, solution: format(solution), level: 2, hardestCount: g.hardestCount, clues };
  }
}

let t0 = Date.now();
const smallStages = [...[2, 4, 6].map((b) => mini(4, b)), ...[6, 9, 12].map((b) => mini(6, b))];
// 연습: 4×4 빈칸 6–8, 6×6 빈칸 12–13(마지막 남은 칸만으로는 14칸 이상이 사실상 안 나온다). M4-1이 레벨 1 예제다.
const MINI_COUNT = 20;
for (const size of [4, 6] as const) {
  const [lo, hi] = size === 4 ? [6, 8] : [12, 13];
  bank.mini[size] = Array.from({ length: MINI_COUNT }, (_, i) => ({ id: `M${size}-${i + 1}`, ...mini(size, lo + (i % (hi - lo + 1))) }));
}
console.log(`작은 판: 스테이지 6개, 연습 ${MINI_COUNT * 2}개 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);

t0 = Date.now();
// S11–S25: 주어진 숫자 50 → 26 고르게. levels[2]: 50 → 36을 되풀이(L2-1이 예제라 가장 넉넉하게).
const stage2 = Array.from({ length: STAGES[2] }, (_, i) => level2(Math.round(50 - (i * 24) / (STAGES[2] - 1))));
bank.levels[2] = Array.from({ length: PRACTICE }, (_, i) => ({ id: `L2-${i + 1}`, ...level2(50 - (i % 15)) }));
console.log(`레벨 2: 스테이지 ${stage2.length}개, 연습 ${PRACTICE}개 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);

bank.stages.splice(0, 6, ...smallStages.map((p) => ({ id: '', ...p })));
bank.stages.splice(10, STAGES[2], ...stage2.map((p) => ({ id: '', ...p })));
bank.stages.forEach((p, i) => (p.id = `S${i + 1}`));

writeFileSync('data/bank.json', JSON.stringify(bank, null, 1) + '\n');
console.log(`완료: 스테이지 ${bank.stages.length}개`);
