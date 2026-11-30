'use client';

import { useEffect, useReducer, useRef, type ReactNode } from 'react';
import { keyCommand } from '@/game/keys';
import { canHint, initGame, isGiven, isWrong, reducer, stars, type Action, type GameState } from '@/game/state';
import { Board, stepMarks } from './Board';
import { NumberPad, ToolBar, type ToolId } from './NumberPad';
import { Bubble, useToast } from './ui';
import { rulesFor } from '@/game/rules';

export type Guide = { cell: number; digit: number; text: string };
type GameProps = {
  puzzle: string;
  solution: string;
  hintLimit: number | null;
  onDone?: (r: { stars: 1 | 2 | 3; mistakes: number; hintsUsed: number; board: string }) => void;
  guide?: Guide | null; // 예제 모드: 이 칸·숫자만 받는다
  guideTitle?: string;
  onGuideDone?: () => void;
  tools?: ToolId[];
  status?: (r: { mistakes: number; hintsUsed: number }) => ReactNode; // 판 위 상태 줄
  footnote?: (r: { hintsLeft: number | null }) => ReactNode; // 도구 아래 안내 한 줄
};

// 힌트 단계에 따라 판에 칠할 칸을 고른다.
function hintMarks(s: GameState) {
  const h = s.hint;
  if (!h || s.hintStage === 0) return {};
  if (h.kind === 'error') return { bad: h.cells };
  return h.kind === 'steps' ? stepMarks(h.steps, s.hintStage) : {};
}

const ALL_TOOLS: ToolId[] = ['hint', 'auto', 'memo', 'erase', 'undo'];
const NUDGE = '여기가 아니에요 · 노란 칸을 눌러 주세요';

export function Game({ puzzle, solution, hintLimit, onDone, guide, guideTitle, onGuideDone, tools = ALL_TOOLS, status, footnote }: GameProps) {
  const [s, dispatch] = useReducer(reducer, null, () => initGame(puzzle, solution, hintLimit));
  const rules = rulesFor(puzzle);
  const { size } = rules;
  const [toast, showToast] = useToast();
  const nudge = () => showToast(NUDGE);

  const doneRef = useRef(false);
  useEffect(() => {
    if (s.done && !doneRef.current) {
      doneRef.current = true;
      onDone?.({ stars: stars(s), mistakes: s.mistakes, hintsUsed: s.hintsUsed, board: s.grid.join('') });
    }
  }, [s, onDone]);

  const select = (cell: number) => {
    if (guide && cell !== guide.cell) return nudge();
    dispatch({ type: 'select', cell });
  };
  const input = (digit: number) => {
    if (guide) {
      if (s.selected !== guide.cell) return nudge();
      if (digit !== guide.digit) return showToast('다시 세어 볼까요?');
      dispatch({ type: 'input', digit });
      return onGuideDone?.();
    }
    dispatch({ type: 'input', digit });
  };
  const act = (a: Action) => (guide ? nudge() : dispatch(a));

  // 키보드: 최신 핸들러를 ref로 들고 있다가 부른다.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
    const cmd = keyCommand(e);
    if (!cmd) return;
    e.preventDefault();
    if (cmd.type === 'digit') input(cmd.digit);
    else if (cmd.type === 'erase') act({ type: 'erase' });
    else if (cmd.type === 'undo') act({ type: 'undo' });
    else if (cmd.type === 'memo') act({ type: 'toggleMemo' });
    else {
      const cur = s.selected;
      if (cur === null) return select(0);
      const next = cur + cmd.delta;
      const sameRow = Math.abs(cmd.delta) === 1 ? Math.floor(next / size) === Math.floor(cur / size) : true;
      if (next >= 0 && next < size * size && sameRow) select(next);
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const marks = s.autoCands ? rules.candidates(s.grid) : s.notes;
  const hintsLeft = s.hintLimit === null ? null : s.hintLimit - s.hintsUsed;
  const left = Array.from({ length: size + 1 }, (_, d) => size - s.grid.filter((v, i) => v === d && s.solution[i] === d).length);
  const hint = s.hint && s.hintStage > 0 ? s.hint : null;
  const hintMsg = !hint ? null : hint.kind === 'unavailable' ? '지금은 힌트를 줄 수 없어요.' : rules.hintText(hint, s.hintStage as 1 | 2 | 3);
  const onTool = (t: ToolId) =>
    dispatch({ type: ({ hint: 'hint', auto: 'toggleAuto', memo: 'toggleMemo', erase: 'erase', undo: 'undo' } as const)[t] });

  return (
    <div className="flex w-full flex-col gap-2">
      {toast}
      {status?.({ mistakes: s.mistakes, hintsUsed: s.hintsUsed })}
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
        <div className="mt-1"><Bubble title={guideTitle}>{guide.text}</Bubble></div>
      ) : (
        <>
          {hintMsg && <div className="mt-1"><Bubble title={`힌트 ${'①②③'[s.hintStage - 1]}`} tone={hint?.kind === 'error' ? 'danger' : 'surface'}>{hintMsg}</Bubble></div>}
          <ToolBar
            tools={tools}
            on={{ memo: s.memoMode, auto: s.autoCands }}
            disabled={{ hint: !canHint(s), erase: s.done, undo: s.done || !s.history.length, memo: s.done }}
            badge={hintsLeft}
            onTool={onTool}
          />
          {footnote?.({ hintsLeft })}
        </>
      )}
      <NumberPad left={left} size={size} onDigit={input} disabled={s.done} />
    </div>
  );
}
