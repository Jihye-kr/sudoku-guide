'use client';

import { useEffect, useReducer, useRef, useState } from 'react';
import { computeCandidates } from '@/engine/board';
import { canHint, initGame, isGiven, isWrong, reducer, stars, type Action, type GameState } from '@/game/state';
import { Board } from './Board';
import { HintPanel } from './HintPanel';
import { NumberPad } from './NumberPad';

export type Guide = { cell: number; digit: number; text: string };
type GameProps = {
  puzzle: string;
  solution: string;
  hintLimit: number | null;
  onDone?: (r: { stars: 1 | 2 | 3; mistakes: number; hintsUsed: number }) => void;
  guide?: Guide | null; // 예제 모드: 이 칸·숫자만 받는다
  onGuideDone?: () => void;
};

// 힌트 단계에 따라 판에 칠할 칸을 고른다.
function hintMarks(s: GameState) {
  const h = s.hint;
  if (!h || s.hintStage === 0) return {};
  if (h.kind === 'error') return { bad: h.cells };
  if (h.kind !== 'steps') return {};
  const first = h.steps[0];
  const area = first.units.flatMap((u) => u.cells);
  if (s.hintStage === 1) return { area };
  if (s.hintStage === 2) return { area, focus: first.cells };
  const struck = new Map<number, number>();
  for (const st of h.steps) for (const e of st.eliminations ?? []) struck.set(e.cell, (struck.get(e.cell) ?? 0) | (1 << e.digit));
  const placed = h.steps.at(-1)!.placement!;
  return { area, focus: first.cells, target: [placed.cell], struck };
}

export function Game({ puzzle, solution, hintLimit, onDone, guide, onGuideDone }: GameProps) {
  const [s, dispatch] = useReducer(reducer, null, () => initGame(puzzle, solution, hintLimit));
  const [nudge, setNudge] = useState(false);

  const doneRef = useRef(false);
  useEffect(() => {
    if (s.done && !doneRef.current) {
      doneRef.current = true;
      onDone?.({ stars: stars(s), mistakes: s.mistakes, hintsUsed: s.hintsUsed });
    }
  }, [s, onDone]);

  const select = (cell: number) => {
    if (guide && cell !== guide.cell) return setNudge(true);
    setNudge(false);
    dispatch({ type: 'select', cell });
  };
  const input = (digit: number) => {
    if (guide) {
      if (s.selected !== guide.cell || digit !== guide.digit) return setNudge(true);
      dispatch({ type: 'input', digit });
      setNudge(false);
      return onGuideDone?.();
    }
    dispatch({ type: 'input', digit });
  };
  const act = (a: Action) => (guide ? setNudge(true) : dispatch(a));

  // 키보드: 최신 핸들러를 ref로 들고 있다가 부른다.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
    const cur = s.selected ?? 0;
    const move: Record<string, number> = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
    if (/^[1-9]$/.test(e.key)) input(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete') act({ type: 'erase' });
    else if (e.key in move) {
      const next = cur + move[e.key];
      const sameRow = Math.abs(move[e.key]) === 1 ? Math.floor(next / 9) === Math.floor(cur / 9) : true;
      if (next >= 0 && next < 81 && sameRow) select(s.selected === null ? 0 : next);
    } else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) act({ type: 'undo' });
    else if (e.key === 'n' || e.key === 'N') act({ type: 'toggleMemo' });
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const marks = s.autoCands ? computeCandidates(s.grid) : s.notes;
  const left = s.hintLimit === null ? null : s.hintLimit - s.hintsUsed;

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <Board
        grid={s.grid}
        given={(c) => isGiven(s, c)}
        wrong={(c) => isWrong(s, c)}
        marks={marks}
        selected={s.selected}
        onSelect={s.done ? undefined : select}
        {...(guide ? { focus: [guide.cell] } : hintMarks(s))}
      />
      {guide ? (
        <p className="w-full max-w-[28rem] rounded-lg bg-amber-50 p-3 text-sm leading-relaxed" aria-live="polite">
          {nudge ? <span className="font-medium text-red-600">여기가 아니에요. 노란 칸을 보세요.</span> : guide.text}
        </p>
      ) : (
        <p className="w-full max-w-[28rem] text-right text-xs text-slate-500">오답 {s.mistakes}</p>
      )}
      <NumberPad
        disabled={s.done}
        onDigit={input}
        onErase={() => act({ type: 'erase' })}
        onUndo={() => act({ type: 'undo' })}
        memoMode={s.memoMode}
        onMemo={() => act({ type: 'toggleMemo' })}
        autoCands={s.autoCands}
        onAuto={() => dispatch({ type: 'toggleAuto' })}
      />
      {!guide && !s.done && (
        <HintPanel hint={s.hint} stage={s.hintStage} left={left} enabled={canHint(s)} onHint={() => dispatch({ type: 'hint' })} />
      )}
    </div>
  );
}
