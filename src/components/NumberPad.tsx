type Props = {
  onDigit: (d: number) => void;
  onErase: () => void;
  onUndo: () => void;
  memoMode: boolean;
  onMemo: () => void;
  autoCands: boolean;
  onAuto: () => void;
  disabled?: boolean;
};

const tool = 'rounded-lg border border-slate-300 bg-white py-2 text-sm text-slate-700 active:bg-slate-100 disabled:opacity-40';

export function NumberPad({ onDigit, onErase, onUndo, memoMode, onMemo, autoCands, onAuto, disabled }: Props) {
  return (
    <div className="flex w-full max-w-[28rem] flex-col gap-2">
      <div className="grid grid-cols-9 gap-1">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <button
            key={d}
            type="button"
            disabled={disabled}
            onClick={() => onDigit(d)}
            className="rounded-lg bg-indigo-50 py-3 text-xl font-medium text-indigo-800 active:bg-indigo-200 disabled:opacity-40"
          >
            {d}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1">
        <button type="button" className={tool} disabled={disabled} onClick={onErase}>지우기</button>
        <button type="button" className={`${tool} ${memoMode ? 'border-indigo-600 bg-indigo-600 text-white' : ''}`} disabled={disabled} onClick={onMemo} aria-pressed={memoMode}>
          메모 {memoMode ? 'ON' : 'OFF'}
        </button>
        <button type="button" className={tool} disabled={disabled} onClick={onUndo}>되돌리기</button>
        <button type="button" className={`${tool} ${autoCands ? 'border-indigo-600 text-indigo-700' : ''}`} onClick={onAuto} aria-pressed={autoCands}>
          자동 후보
        </button>
      </div>
    </div>
  );
}
