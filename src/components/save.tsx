'use client';

import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createSaver, IDLE, type Save } from '@/game/saver';
import { btn, Chip } from '@/components/ui';

export function useSave() {
  const [save, setSave] = useState<Save>(IDLE);
  const [saver] = useState(() => createSaver(setSave));
  useEffect(() => () => saver.reset(), [saver]);
  return { save, run: saver.run, retry: saver.retry, reset: saver.reset };
}

export function SaveNote({ save, retry, label }: { save: Save; retry: () => void; label: string }) {
  const path = usePathname();
  if (save.status === 'ok') return save.points > 0 ? <Chip>{label} +{save.points}점</Chip> : null;
  if (save.status === 'rejected') return <p className="rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">이 기록은 저장할 수 없어요</p>;
  if (save.status !== 'retry') return null;
  return (
    <div role="alert" className="anim-in flex items-center justify-between gap-3 rounded-lg bg-danger-soft px-4 py-2 text-sm text-danger">
      <span>기록을 저장하지 못했어요</span>
      <span className="flex items-center gap-1">
        {save.expired && <Link href={`/login?next=${encodeURIComponent(path)}`} className="inline-flex h-11 items-center px-2 font-bold underline underline-offset-4">다시 로그인</Link>}
        <button type="button" onClick={retry} disabled={save.busy} className={btn.sm}>다시 저장</button>
      </span>
    </div>
  );
}
