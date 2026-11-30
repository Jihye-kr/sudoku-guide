import type { SubmitResult } from './account';

// 기록 저장 결과. retry = 네트워크 등으로 못 저장(다시 저장 가능), rejected = 서버가 거절(다시 저장 없음)
export type Save = { status: 'idle' | 'ok' | 'retry' | 'rejected'; points: number; busy: boolean; expired: boolean };
export const IDLE: Save = { status: 'idle', points: 0, busy: false, expired: false };

// reset() 이후에 늦게 도착한 결과는 gen이 달라 버린다.
export function createSaver(emit: (s: Save) => void) {
  let gen = 0;
  let busy = false;
  let job: { fn: () => Promise<SubmitResult>; onOk?: () => void } | null = null;
  let cur = IDLE;
  const set = (s: Save) => emit((cur = s));

  async function exec() {
    const j = job;
    if (!j || busy) return;
    busy = true;
    const mine = gen;
    set({ ...cur, busy: true });
    let r: SubmitResult;
    try { r = await j.fn(); } catch { r = { ok: false, error: 'network' }; }
    if (mine !== gen) return;
    busy = false;
    if (r.ok) { j.onOk?.(); set({ status: 'ok', points: r.pointsAdded, busy: false, expired: false }); }
    else set({ status: r.error === 'network' || r.error === 'not_signed_in' ? 'retry' : 'rejected', points: 0, busy: false, expired: r.error === 'not_signed_in' });
  }
  return {
    run(fn: () => Promise<SubmitResult>, onOk?: () => void) { job = { fn, onOk }; set({ ...IDLE }); void exec(); },
    retry: exec,
    reset() { gen++; busy = false; job = null; set(IDLE); },
  };
}
