import { Icon, type IconName } from './ui';

// 숫자 size칸(4·6·9). 아래 작은 숫자는 판에 더 넣을 수 있는 개수, 다 쓰면 체크.
export function NumberPad({ left, size = 9, onDigit, disabled }: { left: number[]; size?: number; onDigit: (d: number) => void; disabled?: boolean }) {
  return (
    <div style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }} className="grid gap-1">
      {Array.from({ length: size }, (_, i) => i + 1).map((d) => {
        const done = left[d] <= 0;
        return (
          <button
            key={d}
            type="button"
            disabled={disabled}
            onClick={() => onDigit(d)}
            aria-label={`${d}${done ? ', 다 씀' : `, ${left[d]}개 남음`}`}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-md transition-[transform,background-color] duration-[120ms] active:scale-[0.97] disabled:opacity-40 ${
              done ? 'text-brand-strong opacity-50 shadow-[inset_0_0_0_1.5px_var(--color-brand)]' : 'bg-primary text-white active:bg-primary-pressed'}`}
          >
            <span className="font-num text-[22px] leading-none font-black">{d}</span>
            <span className="text-caption leading-none">{done ? <Icon name="check" size={16} /> : left[d]}</span>
          </button>
        );
      })}
    </div>
  );
}

export type ToolId = 'hint' | 'auto' | 'memo' | 'erase' | 'undo';
const TOOL: Record<ToolId, [IconName, string]> = {
  hint: ['hint', '힌트'], auto: ['auto', '자동 후보'], memo: ['memo', '메모'], erase: ['erase', '지우기'], undo: ['undo', '되돌리기'],
};

type ToolBarProps = {
  tools: ToolId[];
  on: Partial<Record<ToolId, boolean>>; // 켜진 도구(메모·자동 후보)
  disabled: Partial<Record<ToolId, boolean>>;
  badge?: number | null; // 힌트 남은 횟수
  onTool: (t: ToolId) => void;
};

export function ToolBar({ tools, on, disabled, badge, onTool }: ToolBarProps) {
  return (
    <div className="flex gap-1">
      {tools.map((t) => {
        const [icon, label] = TOOL[t];
        const pressed = t === 'memo' || t === 'auto' ? !!on[t] : undefined;
        return (
          <button
            key={t}
            type="button"
            onClick={() => onTool(t)}
            disabled={disabled[t]}
            aria-pressed={pressed}
            aria-label={t === 'hint' && badge != null ? `${label}, ${badge}번 남음` : label}
            className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-caption transition-[transform,background-color] duration-[120ms] active:scale-[0.97] disabled:opacity-40 ${
              pressed ? 'bg-primary font-bold text-white' : 'text-plum-800 active:bg-sunken'}`}
          >
            <Icon name={icon} size={24} className={pressed ? '' : 'text-brand-strong'} />
            {label}
            {t === 'hint' && badge != null && (
              <span aria-hidden className="absolute top-0.5 right-[calc(50%-24px)] min-w-5 rounded-sm bg-primary px-1 font-num text-caption leading-5 font-bold text-white">
                {badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
