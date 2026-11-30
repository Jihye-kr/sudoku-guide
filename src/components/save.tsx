'use client';

import { useCallback, useRef, useState } from 'react';
import type { SubmitResult } from '@/game/account';
import { btn, Chip } from '@/components/ui';

// 기록 저장 결과. retry = 네트워크 등으로 못 저장(다시 저장 가능), rejected = 서버가 거절(다시 저장 없음)
type Save = { status: 'idle' | 'ok' | 'retry' | 'rejected'; points: number; busy: boolean };
const IDLE: Save = { status: 'idle', points: 0, busy: false };

export function useSave() {
  const [save, setSave] = useState<Save>(IDLE);
  const job = useRef<{ fn: () => Promise<SubmitResult>; onOk?: () => void } | null>(null);
  const busy = useRef(false);
  const exec = useCallback(async () => {
    const j = job.current;
    if (!j || busy.current) return;
    busy.current = true;
    setSave((s) => ({ ...s, busy: true }));
    let r: SubmitResult;
    try { r = await j.fn(); } catch { r = { ok: false, error: 'network' }; }
    busy.current = false;
    if (r.ok) { j.onOk?.(); setSave({ status: 'ok', points: r.pointsAdded, busy: false }); }
    else setSave({ status: r.error === 'network' || r.error === 'not_signed_in' ? 'retry' : 'rejected', points: 0, busy: false });
  }, []);
  const run = useCallback((fn: () => Promise<SubmitResult>, onOk?: () => void) => { job.current = { fn, onOk }; void exec(); }, [exec]);
  const reset = useCallback(() => { job.current = null; setSave(IDLE); }, []);
  return { save, run, retry: exec, reset };
}

export function SaveNote({ save, retry, label }: { save: Save; retry: () => void; label: string }) {
  if (save.status === 'ok') return save.points > 0 ? <Chip>{label} +{save.points}점</Chip> : null;
  if (save.status === 'rejected') return <p className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">이 기록은 저장할 수 없어요</p>;
  if (save.status !== 'retry') return null;
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-soft px-4 py-2 text-sm text-danger">
      <span>기록을 저장하지 못했어요</span>
      <button type="button" onClick={retry} disabled={save.busy} className={btn.sm}>다시 저장</button>
    </div>
  );
}
