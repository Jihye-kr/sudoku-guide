import { bits } from '@/engine/board';
import { rulesFor } from '@/game/rules';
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

// 판 크기별 숫자·메모 글자 크기(작은 판일수록 칸이 커서 더 크게)
const DIGIT = { 4: 'text-[clamp(2rem,11vw,3rem)]', 6: 'text-[clamp(1.5rem,8vw,2.25rem)]', 9: 'text-[clamp(1.25rem,6vw,1.75rem)]' } as const;
const MEMO = { 4: 'text-[clamp(0.9rem,4.5vw,1.25rem)]', 6: 'text-[clamp(0.7rem,3.2vw,1rem)]', 9: 'text-[clamp(0.55rem,2.3vw,0.75rem)]' } as const;

export function Board({ grid, given, wrong, marks, selected = null, area = [], focus = [], target = [], bad = [], struck, onSelect }: BoardProps) {
  const { size, boxRows, boxCols, peers: PEERS } = rulesFor(grid);
  const lines = Array.from({ length: size }, (_, i) => i);
  const peers = selected === null ? [] : PEERS[selected];
  const selDigit = selected === null ? 0 : grid[selected];
  // 칸 바탕 우선순위와 색: docs/design-system.md §2 판 색
  const bg = (c: number) =>
    c === selected ? 'bg-plum-800 text-white shadow-[inset_0_0_0_2px_var(--color-accent)]'
    : bad.includes(c) ? 'bg-danger-soft'
    : target.includes(c) ? 'bg-success-soft'
    : focus.includes(c) ? 'bg-accent shadow-[inset_0_0_0_2px_var(--color-plum-800)]'
    : area.includes(c) ? 'bg-yellow-100'
    : selDigit && grid[c] === selDigit ? 'bg-pink-100'
    : peers.includes(c) ? 'bg-pink-50'
    : 'bg-surface';

  return (
    <div role="grid" aria-label="스도쿠 판" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }} className="grid w-full overflow-hidden rounded-lg border-[3px] border-brand bg-surface select-none">
      {lines.map((r) => (
        <div role="row" key={r} className="contents">
          {lines.map((i) => r * size + i).map((c) => {
            const v = grid[c];
            const col = c % size;
            const edge = `${col % boxCols === boxCols - 1 && col < size - 1 ? 'border-r-2 border-r-brand' : col < size - 1 ? 'border-r border-r-pink-200' : ''} ${
              r % boxRows === boxRows - 1 && r < size - 1 ? 'border-b-2 border-b-brand' : r < size - 1 ? 'border-b border-b-pink-200' : ''}`;
            const isWrong = wrong?.(c) ?? false;
            const sel = c === selected;
            const color = given(c) ? `font-black ${sel ? '' : 'text-ink-900'}` : `font-bold ${sel ? '' : isWrong ? 'text-danger' : 'text-brand-strong'}`;
            const strike = struck?.get(c) ?? 0;
            const small = v ? 0 : (marks?.[c] ?? 0) | strike;
            return (
              <button
                key={c}
                type="button"
                role="gridcell"
                aria-label={`${r + 1}행 ${col + 1}열, ${v || '빈칸'}${isWrong ? ', 틀림' : ''}`}
                aria-selected={c === selected}
                onClick={() => onSelect?.(c)}
                disabled={!onSelect}
                className={`relative flex aspect-square items-center justify-center transition-colors duration-[120ms] font-num ${DIGIT[size]} leading-none ${edge} ${bg(c)}`}
              >
                {isWrong && <span aria-hidden className="absolute top-0 right-0 border-t-[9px] border-l-[9px] border-t-danger border-l-transparent" />}
                {v ? (
                  <span key={v} className={`${color} ${isWrong ? 'anim-shake' : 'anim-pop'}`}>{v}</span>
                ) : small ? (
                  <span style={{ gridTemplateColumns: `repeat(${boxCols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${boxRows}, minmax(0, 1fr))` }} className={`absolute inset-0 grid p-px font-sans ${MEMO[size]} leading-none font-medium ${sel ? 'text-white' : 'text-muted'}`}>
                    {lines.map((i) => i + 1).map((d) => (
                      <span key={d} className={`flex items-center justify-center ${strike & (1 << d) ? 'font-bold text-danger line-through' : ''}`}>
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
