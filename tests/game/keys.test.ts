import { expect, test } from 'vitest';
import { keyCommand } from '@/game/keys';

const k = (key: string, mods: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey', boolean>> = {}) =>
  keyCommand({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });

test('숫자·지우기·메모·되돌리기·이동', () => {
  expect(k('5')).toEqual({ type: 'digit', digit: 5 });
  expect(k('Backspace')).toEqual({ type: 'erase' });
  expect(k('n')).toEqual({ type: 'memo' });
  expect(k('z', { metaKey: true })).toEqual({ type: 'undo' });
  expect(k('ArrowUp')).toEqual({ type: 'move', delta: -9 });
});
test('Cmd/Ctrl/Alt와 함께 누른 키는 브라우저에 맡긴다 (M1)', () => {
  expect(k('1', { metaKey: true })).toBeNull();
  expect(k('n', { ctrlKey: true })).toBeNull();
  expect(k('3', { altKey: true })).toBeNull();
  expect(k('z')).toBeNull();
});
