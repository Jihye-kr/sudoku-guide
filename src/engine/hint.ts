import { colOf, rowOf } from './board';
import { solveLogically } from './solver';
import type { CellDigit, Grid, Step, TechniqueId, Unit } from './types';

export const TECHNIQUE_NAMES: Record<TechniqueId, string> = {
  'full-house': '마지막 남은 칸',
  'hidden-single': '숨은 싱글',
  'naked-single': '외톨이 후보',
  'naked-pair': '짝',
  'hidden-pair': '숨은 짝',
  'naked-triple': '세쌍',
  'hidden-triple': '숨은 세쌍',
  pointing: '포인팅',
  'box-line': '박스-줄',
  'x-wing': 'X-윙',
  'xy-wing': 'XY-윙',
};

export type HintResult =
  | { kind: 'solved' }
  | { kind: 'error'; cells: number[] }
  | { kind: 'steps'; steps: Step[] };

// 사용자 메모는 쓰지 않고 현재 판에서 후보를 새로 계산한다(스펙 5.2).
// 제거 단계만으로는 판이 바뀌지 않으므로, 숫자 하나가 확정될 때까지의 단계를 함께 돌려준다.
export function getHint(grid: Grid, solution: Grid): HintResult {
  const wrong = grid.flatMap((v, c) => (v && v !== solution[c] ? [c] : []));
  if (wrong.length) return { kind: 'error', cells: wrong };
  if (grid.every((v) => v)) return { kind: 'solved' };
  const { steps } = solveLogically(grid);
  const end = steps.findIndex((s) => s.placement);
  // ponytail: 은행 퍼즐은 기법으로 풀리고 맞는 숫자만 더해졌으니 여기 올 수 없다. 오면 버그다.
  if (end < 0) throw new Error('기법으로 다음 숫자를 찾을 수 없는 판');
  return { kind: 'steps', steps: steps.slice(0, end + 1) };
}

const BOX_NAMES = ['왼쪽 위', '위', '오른쪽 위', '왼쪽', '가운데', '오른쪽', '왼쪽 아래', '아래', '오른쪽 아래'];
const cellName = (c: number) => `${rowOf(c) + 1}행 ${colOf(c) + 1}열`;
const unitName = (u: Unit) =>
  u.kind === 'row' ? `${u.index + 1}번째 줄` : u.kind === 'col' ? `${u.index + 1}번째 세로줄` : `${BOX_NAMES[u.index]} 상자`;
// 받침이 있으면 '을', 없으면 '를'
const eul = (word: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code <= 11171 && code % 28 ? '을' : '를');
};
const list = (cells: number[]) => cells.map(cellName).join(', ');
const digitsOf = (es: CellDigit[]) => [...new Set(es.map((e) => e.digit))].sort().join(', ');

function explain(s: Step): string {
  const u = s.units.map(unitName);
  if (s.placement) {
    const { cell, digit } = s.placement;
    const result = `→ ${cellName(cell)}은 ${digit}`;
    if (s.technique === 'full-house') return `${u[0]}에 빈칸이 하나만 남았어요 ${result}`;
    if (s.technique === 'hidden-single') return `${u[0]}에서 숫자 ${digit}의 자리는 여기뿐이에요 ${result}`;
    return `${cellName(cell)}에 들어갈 수 있는 숫자는 하나뿐이에요 ${result}`;
  }
  const es = s.eliminations ?? [];
  const result = `→ ${list([...new Set(es.map((e) => e.cell))])}에서 후보 ${digitsOf(es)} 지우기`;
  const ds = (s.digits ?? []).join(', ');
  const nakedReason = `${u[0]}의 ${list(s.cells)}에는 숫자 ${ds}만 들어가요. 그래서 ${u[0]}의 다른 칸에는 그 숫자가 못 들어가요`;
  const hiddenReason = `${u[0]}에서 숫자 ${ds}의 자리는 ${list(s.cells)}뿐이에요. 그래서 이 칸들에는 다른 숫자가 못 들어가요`;
  const reason: Record<string, string> = {
    'naked-pair': nakedReason,
    'naked-triple': nakedReason,
    'hidden-pair': hiddenReason,
    'hidden-triple': hiddenReason,
    pointing: `${u[0]}에서 숫자 ${digitsOf(es)}의 자리가 모두 ${u[1]}에 있어요. 그래서 ${u[1]}의 상자 밖 칸에는 못 들어가요`,
    'box-line': `${u[0]}에서 숫자 ${digitsOf(es)}의 자리가 모두 ${u[1]} 안에 있어요. 그래서 그 상자의 다른 칸에는 못 들어가요`,
    'x-wing': `${u[0]}과 ${u[1]}에서 숫자 ${digitsOf(es)}의 자리가 같은 두 곳(${list(s.cells)})뿐이에요. 그래서 그 두 교차줄의 다른 칸에는 못 들어가요`,
    'xy-wing': `${cellName(s.cells[0])}이 어떤 숫자가 되든 ${cellName(s.cells[1])}이나 ${cellName(s.cells[2])} 중 한 칸은 반드시 숫자 ${digitsOf(es)}의 자리가 돼요. 그래서 두 칸을 함께 보는 칸에는 못 들어가요`,
  };
  return `${reason[s.technique]} ${result}`;
}

export function hintText(r: HintResult, stage: 1 | 2 | 3): string {
  if (r.kind === 'solved') return '다 풀었어요!';
  if (r.kind === 'error') return `${list(r.cells)}에 들어간 숫자가 틀렸어요. 먼저 고쳐 보세요.`;
  const first = r.steps[0];
  if (stage === 1) return `${eul(first.units.map(unitName).join(', '))} 보세요.`;
  if (stage === 2) return `'${TECHNIQUE_NAMES[first.technique]}' 기법을 써보세요.`;
  return r.steps.map(explain).join('\n');
}
