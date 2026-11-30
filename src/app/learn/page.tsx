'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LESSONS } from '@/content/lessons';
import { TECHNIQUE_NAMES } from '@/engine/hint';
import type { Level } from '@/engine/types';
import { EMPTY, isLevelOpen, loadProgress, type Progress } from '@/game/progress';

export default function LearnPage() {
  const [p, setP] = useState<Progress>(EMPTY);
  useEffect(() => setP(loadProgress()), []);

  return (
    <>
      <header className="flex items-center justify-between">
        <Link href="/" className="text-sm text-slate-600">← 홈</Link>
        <h1 className="text-lg font-bold">배우기</h1>
        <span className="w-10" />
      </header>
      {([1, 2, 3, 4, 5, 6] as Level[]).map((L) => {
        const open = isLevelOpen(p, L);
        const cleared = p.learnCleared.includes(L);
        const body = (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-800">{L}</span>
            <span className="flex-1">
              <span className="block font-bold">{LESSONS[L].title}</span>
              <span className="block text-xs text-slate-500">{LESSONS[L].techniques.map((t) => TECHNIQUE_NAMES[t]).join(' · ')}</span>
            </span>
            <span aria-hidden className="text-lg">{cleared ? '✓' : open ? '' : '🔒'}</span>
          </>
        );
        const cls = 'flex items-center gap-3 rounded-2xl border p-4';
        const label = `레벨 ${L} ${LESSONS[L].title}${cleared ? ', 통과' : open ? '' : ', 잠김'}`;
        return open ? (
          <Link key={L} href={`/learn/${L}`} aria-label={label} className={`${cls} border-slate-200 bg-white active:bg-slate-50`}>{body}</Link>
        ) : (
          <div key={L} aria-label={label} className={`${cls} border-transparent bg-slate-100 text-slate-400`}>{body}</div>
        );
      })}
    </>
  );
}
