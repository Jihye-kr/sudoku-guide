import { shuffle } from './generator';
import { TECHNIQUE_NAMES, eul, type HintResult } from './hint';
import type { Grid, Step, Unit } from './types';

export type MiniSize = 4 | 6;
export type Geometry = { size: MiniSize; boxRows: number; boxCols: number; units: Unit[]; peers: number[][]; boxNames: string[] };

const BOX_NAMES: Record<MiniSize, string[]> = {
  4: ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'],
  6: ['왼쪽 위', '오른쪽 위', '왼쪽 가운데', '오른쪽 가운데', '왼쪽 아래', '오른쪽 아래'],
};
const cache = new Map<MiniSize, Geometry>();

export function geometry(size: MiniSize): Geometry {
  const hit = cache.get(size);
  if (hit) return hit;
  const boxRows = 2;
  const boxCols = size / 2;
  const idx = Array.from({ length: size }, (_, i) => i);
  const rows: Unit[] = idx.map((i) => ({ kind: 'row', index: i, cells: idx.map((c) => i * size + c) }));
  const cols: Unit[] = idx.map((i) => ({ kind: 'col', index: i, cells: idx.map((r) => r * size + i) }));
  const boxes: Unit[] = idx.map((i) => {
    const r0 = Math.floor(i / (size / boxCols)) * boxRows;
    const c0 = (i % (size / boxCols)) * boxCols;
    const cells: number[] = [];
    for (let r = 0; r < boxRows; r++) for (let c = 0; c < boxCols; c++) cells.push((r0 + r) * size + c0 + c);
    return { kind: 'box', index: i, cells };
  });
  const units = [...rows, ...cols, ...boxes];
  const peers = Array.from({ length: size * size }, (_, cell) => [
    ...new Set(units.filter((u) => u.cells.includes(cell)).flatMap((u) => u.cells).filter((c) => c !== cell)),
  ]);
  const geo = { size, boxRows, boxCols, units, peers, boxNames: BOX_NAMES[size] };
  cache.set(size, geo);
  return geo;
}

export function parseMini(s: string, size: MiniSize): Grid {
  if (s.length !== size * size) throw new Error(`길이가 ${size * size}이어야 해요`);
  return [...s].map(Number);
}

export function miniCandidates(g: Grid, geo: Geometry): number[] {
  return g.map((v, c) => {
    if (v) return 0;
    let m = 0;
    for (let d = 1; d <= geo.size; d++) m |= 1 << d;
    for (const p of geo.peers[c]) if (g[p]) m &= ~(1 << g[p]);
    return m;
  });
}

// 빈칸이 하나만 남은 영역(행, 열, 상자 순)의 그 칸과 숫자
function fullHouse(g: Grid, geo: Geometry): { unit: Unit; cell: number; digit: number } | null {
  for (const unit of geo.units) {
    const empty = unit.cells.filter((c) => !g[c]);
    if (empty.length !== 1) continue;
    const used = new Set(unit.cells.map((c) => g[c]));
    const digit = Array.from({ length: geo.size }, (_, i) => i + 1).find((d) => !used.has(d))!;
    return { unit, cell: empty[0], digit };
  }
  return null;
}

export function miniHint(grid: Grid, solution: Grid, geo: Geometry): HintResult {
  const wrong = grid.flatMap((v, c) => (v && v !== solution[c] ? [c] : []));
  if (wrong.length) return { kind: 'error', cells: wrong };
  if (grid.every((v) => v)) return { kind: 'solved' };
  const f = fullHouse(grid, geo);
  if (!f) throw new Error('마지막 남은 칸으로 다음 숫자를 찾을 수 없는 판');
  const step: Step = {
    technique: 'full-house',
    units: [f.unit],
    cells: f.unit.cells.filter((c) => c !== f.cell),
    placement: { cell: f.cell, digit: f.digit },
  };
  return { kind: 'steps', steps: [step] };
}

export function miniHintText(r: HintResult, stage: 1 | 2 | 3, geo: Geometry): string {
  const cellName = (c: number) => `${Math.floor(c / geo.size) + 1}행 ${(c % geo.size) + 1}열`;
  const unitName = (u: Unit) =>
    u.kind === 'row' ? `${u.index + 1}행` : u.kind === 'col' ? `${u.index + 1}열` : `${geo.boxNames[u.index]} 상자`;
  if (r.kind === 'solved') return '다 풀었어요!';
  if (r.kind === 'error') return `${r.cells.map(cellName).join(', ')}에 들어간 숫자가 틀렸어요. 먼저 고쳐 보세요.`;
  const s = r.steps[0];
  if (stage === 1) return `${eul(s.units.map(unitName).join(', '))} 보세요.`;
  if (stage === 2) return `'${TECHNIQUE_NAMES[s.technique]}' 기법을 써보세요.`;
  const { cell, digit } = s.placement!;
  return `${unitName(s.units[0])}에 빈칸이 하나만 남았어요 → ${cellName(cell)}은 ${digit}`;
}

export function solvesByFullHouse(puzzle: Grid, geo: Geometry): boolean {
  const g = [...puzzle];
  for (let f = fullHouse(g, geo); f; f = fullHouse(g, geo)) g[f.cell] = f.digit;
  return g.every((v) => v);
}

function randomSolution(geo: Geometry, rng: () => number): Grid {
  const n = geo.size * geo.size;
  const g: Grid = Array(n).fill(0);
  const digits = Array.from({ length: geo.size }, (_, i) => i + 1);
  const fill = (cell: number): boolean => {
    if (cell === n) return true;
    const cands = miniCandidates(g, geo)[cell];
    for (const d of shuffle(digits, rng)) {
      if (!(cands & (1 << d))) continue;
      g[cell] = d;
      if (fill(cell + 1)) return true;
    }
    g[cell] = 0;
    return false;
  };
  fill(0);
  return g;
}

export function makeMiniPuzzle(size: MiniSize, blanks: number, rng: () => number): { puzzle: string; solution: string } {
  const geo = geometry(size);
  for (let attempt = 0; attempt < 200; attempt++) {
    const solution = randomSolution(geo, rng);
    const puzzle = [...solution];
    let count = 0;
    for (const c of shuffle(solution.map((_, i) => i), rng)) {
      if (count === blanks) break;
      puzzle[c] = 0;
      if (solvesByFullHouse(puzzle, geo)) count++;
      else puzzle[c] = solution[c];
    }
    if (count === blanks) return { puzzle: puzzle.join(''), solution: solution.join('') };
  }
  throw new Error(`${size}×${size} 빈칸 ${blanks}개 퍼즐을 만들지 못했어요`);
}
