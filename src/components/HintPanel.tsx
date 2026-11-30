import { hintText } from '@/engine/hint';
import type { HintView } from '@/game/state';

type Props = { hint: HintView | null; stage: 0 | 1 | 2 | 3; left: number | null; enabled: boolean; onHint: () => void };

export function HintPanel({ hint, stage, left, enabled, onHint }: Props) {
  const text = !hint || stage === 0 ? '' : hint.kind === 'unavailable' ? '지금은 힌트를 줄 수 없어요.' : hintText(hint, stage);
  const label = !hint ? '💡 힌트' : stage < 3 && hint.kind === 'steps' ? '💡 더 알려주세요' : '💡 힌트';
  return (
    <div className="flex w-full max-w-[28rem] flex-col gap-2">
      <button
        type="button"
        onClick={onHint}
        disabled={!enabled}
        className="self-start rounded-lg bg-amber-100 px-3 py-2 text-sm font-medium text-amber-900 active:bg-amber-200 disabled:opacity-40"
      >
        {label}
        {left !== null && ` (남은 횟수 ${left})`}
      </button>
      {text && <p className="whitespace-pre-line rounded-lg bg-amber-50 p-3 text-sm leading-relaxed text-slate-800" aria-live="polite">{text}</p>}
    </div>
  );
}
