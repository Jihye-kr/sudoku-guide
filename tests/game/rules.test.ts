import { PEERS } from '@/engine/board';
import { rulesFor, sizeOf } from '@/game/rules';

test('크기 판단', () => {
  expect(sizeOf('0'.repeat(16))).toBe(4); expect(sizeOf('0'.repeat(36))).toBe(6); expect(sizeOf('0'.repeat(81))).toBe(9);
  expect(() => sizeOf('0'.repeat(20))).toThrow();
  expect(rulesFor('0'.repeat(81)).peers).toBe(PEERS);
});
