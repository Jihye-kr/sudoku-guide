export type KeyCommand =
  | { type: 'digit'; digit: number }
  | { type: 'erase' }
  | { type: 'memo' }
  | { type: 'undo' }
  | { type: 'move'; dir: Dir };

export type Dir = 'up' | 'down' | 'left' | 'right';
const MOVES: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

// 방향키 이동: 판 안에 머물고 줄을 넘어 이어지지 않는다.
export function moveCell(cell: number, dir: Dir, size: number): number {
  const r = Math.floor(cell / size), c = cell % size;
  const nr = r + (dir === 'down' ? 1 : dir === 'up' ? -1 : 0);
  const nc = c + (dir === 'right' ? 1 : dir === 'left' ? -1 : 0);
  return nr < 0 || nr >= size || nc < 0 || nc >= size ? cell : nr * size + nc;
}

// 판 위 키보드 입력. Cmd/Ctrl/Alt 조합은 되돌리기(Cmd/Ctrl+Z)만 받고 나머지는 브라우저에 맡긴다.
export function keyCommand(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): KeyCommand | null {
  const mod = e.ctrlKey || e.metaKey;
  if (e.altKey) return null;
  if (mod) return e.key === 'z' || e.key === 'Z' ? { type: 'undo' } : null;
  if (/^[1-9]$/.test(e.key)) return { type: 'digit', digit: Number(e.key) };
  if (e.key === 'Backspace' || e.key === 'Delete') return { type: 'erase' };
  if (e.key === 'n' || e.key === 'N') return { type: 'memo' };
  if (e.key in MOVES) return { type: 'move', dir: MOVES[e.key] };
  return null;
}
