export type KeyCommand =
  | { type: 'digit'; digit: number }
  | { type: 'erase' }
  | { type: 'memo' }
  | { type: 'undo' }
  | { type: 'move'; delta: number };

const MOVES: Record<string, number> = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };

// 판 위 키보드 입력. Cmd/Ctrl/Alt 조합은 되돌리기(Cmd/Ctrl+Z)만 받고 나머지는 브라우저에 맡긴다.
export function keyCommand(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): KeyCommand | null {
  const mod = e.ctrlKey || e.metaKey;
  if (e.altKey) return null;
  if (mod) return e.key === 'z' || e.key === 'Z' ? { type: 'undo' } : null;
  if (/^[1-9]$/.test(e.key)) return { type: 'digit', digit: Number(e.key) };
  if (e.key === 'Backspace' || e.key === 'Delete') return { type: 'erase' };
  if (e.key === 'n' || e.key === 'N') return { type: 'memo' };
  if (e.key in MOVES) return { type: 'move', delta: MOVES[e.key] };
  return null;
}
