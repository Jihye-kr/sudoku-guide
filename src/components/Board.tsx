import { bits, colOf, PEERS, rowOf } from '@/engine/board';
import type { Grid, Step } from '@/engine/types';

export type BoardProps = {
  grid: Grid;
  given: (cell: number) => boolean;
  wrong?: (cell: number) => boolean;
  marks?: number[]; // 칸마다 보여줄 작은 숫자(비트마스크)
  selected?: number | null;
  area?: number[]; // 힌트 영역 (옅은 노랑)
  focus?: number[]; // 근거 칸·따라 할 칸 (진한 노랑)
  target?: number[]; // 확정 칸 (초록)
  bad?: number[]; // 틀린 칸 (빨강 배경)
  struck?: Map<number, number>; // 칸 → 지울 후보 비트마스크
  onSelect?: (cell: number) => void;
};

const range = Array.from({ length: 81 }, (_, i) => i);

export function Board({ grid, given, wrong, marks, selected = null, area = [], focus = [], target = [], bad = [], struck, onSelect }: BoardProps) {
  const peers = selected === null ? [] : PEERS[selected];
  const selDigit = selected === null ? 0 : grid[selected];
  const bg = (c: number) =>
    c === selected ? 'bg-indigo-200'
    : bad.includes(c) ? 'bg-red-100'
    : target.includes(c) ? 'bg-emerald-200'
    : focus.includes(c) ? 'bg-amber-200'
    : area.includes(c) ? 'bg-amber-50'
    : selDigit && grid[c] === selDigit ? 'bg-indigo-100'
    : peers.includes(c) ? 'bg-slate-100'
    : 'bg-white';

  return (
    <div role="grid" aria-label="스도쿠 판" className="grid w-full max-w-[28rem] grid-cols-9 border-2 border-slate-800 select-none">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((r) => (
        <div role="row" key={r} className="contents">
          {range.slice(r * 9, r * 9 + 9).map((c) => {
            const v = grid[c];
            const col = colOf(c);
            const edge = `${col % 3 === 2 && col < 8 ? 'border-r-2 border-r-slate-800' : col < 8 ? 'border-r border-r-slate-300' : ''} ${
              r % 3 === 2 && r < 8 ? 'border-b-2 border-b-slate-800' : r < 8 ? 'border-b border-b-slate-300' : ''}`;
            const color = given(c) ? 'font-bold text-slate-900' : wrong?.(c) ? 'text-red-600' : 'text-indigo-700';
            const strike = struck?.get(c) ?? 0;
            const small = v ? 0 : (marks?.[c] ?? 0) | strike;
            return (
              <button
                key={c}
                type="button"
                role="gridcell"
                aria-label={`${rowOf(c) + 1}행 ${col + 1}열, ${v || '빈칸'}`}
                aria-selected={c === selected}
                onClick={() => onSelect?.(c)}
                disabled={!onSelect}
                className={`relative aspect-square ${edge} ${bg(c)} flex items-center justify-center text-[clamp(1.1rem,5.5vw,1.6rem)] leading-none`}
              >
                {v ? (
                  <span className={color}>{v}</span>
                ) : small ? (
                  <span className="grid h-full w-full grid-cols-3 grid-rows-3 p-px text-[clamp(0.5rem,2.2vw,0.7rem)] leading-none text-slate-500">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <span key={d} className={`flex items-center justify-center ${strike & (1 << d) ? 'font-bold text-red-600 line-through' : ''}`}>
                        {bits(small).includes(d) ? d : ''}
                      </span>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// 힌트 단계별 강조: 1 영역, 2 + 근거 칸, 3 + 확정 칸과 지울 후보
export function stepMarks(steps: Step[], stage: 1 | 2 | 3): Partial<BoardProps> {
  const first = steps[0];
  const area = first.units.flatMap((u) => u.cells);
  if (stage === 1) return { area };
  if (stage === 2) return { area, focus: first.cells };
  const struck = new Map<number, number>();
  for (const st of steps) for (const e of st.eliminations ?? []) struck.set(e.cell, (struck.get(e.cell) ?? 0) | (1 << e.digit));
  const placed = steps.at(-1)!.placement;
  return { area, focus: first.cells, target: placed ? [placed.cell] : [], struck };
}
