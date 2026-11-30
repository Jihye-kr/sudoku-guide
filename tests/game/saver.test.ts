import { expect, test, vi } from 'vitest';
import { createSaver } from '@/game/saver';
import type { SubmitResult } from '@/game/account';

const later = () => { let res!: (r: SubmitResult) => void; const p = new Promise<SubmitResult>((r) => (res = r)); return { p, res }; };

test('reset 뒤에 늦게 온 결과는 onOk도 상태도 바꾸지 않는다', async () => {
  const states: string[] = [];
  const s = createSaver((st) => states.push(st.status));
  const d = later(); const onOk = vi.fn();
  s.run(() => d.p, onOk);
  s.reset();
  d.res({ ok: true, pointsAdded: 3, points: 3 });
  await d.p; await Promise.resolve();
  expect(onOk).not.toHaveBeenCalled();
  expect(states.at(-1)).toBe('idle');
});

test('reset 뒤에 시작한 저장은 버려지지 않고, 이전 ok를 물려받지 않는다', async () => {
  let cur = { status: 'x' } as { status: string; busy: boolean };
  const s = createSaver((st) => (cur = st));
  const a = later(); s.run(() => a.p);
  a.res({ ok: true, pointsAdded: 3, points: 3 }); await a.p; await Promise.resolve();
  expect(cur.status).toBe('ok');
  s.reset();
  const b = later(); const onOk = vi.fn(); s.run(() => b.p, onOk);
  expect(cur.status).toBe('idle'); expect(cur.busy).toBe(true);
  b.res({ ok: false, error: 'network' }); await b.p; await Promise.resolve();
  expect(cur.status).toBe('retry');
  expect(onOk).not.toHaveBeenCalled();
});

test('저장 중 다시 호출은 무시, 로그인 만료는 expired', async () => {
  let cur: { status: string; expired: boolean } = { status: '', expired: false };
  const s = createSaver((st) => (cur = st));
  const fn = vi.fn(async (): Promise<SubmitResult> => ({ ok: false, error: 'not_signed_in' }));
  s.run(fn); s.retry();
  await Promise.resolve(); await Promise.resolve();
  expect(fn).toHaveBeenCalledTimes(1);
  expect(cur).toMatchObject({ status: 'retry', expired: true });
});
