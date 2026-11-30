'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Level } from '@/engine/types';
import { LEVEL_TITLES, STAGE_COUNT, stageLevel } from '@/game/bank';
import { EMPTY, isStageOpen, loadProgress, starText, type Progress } from '@/game/progress';

const stages = Array.from({ length: STAGE_COUNT }, (_, i) => i + 1);

export default function StagesPage() {
  const [p, setP] = useState<Progress>(EMPTY);
  // 서버 렌더 중에는 localStorage가 없다.
  useEffect(() => setP(loadProgress()), []);

  return (
    <>
      <header className="flex items-center justify-between">
        <Link href="/" className="text-sm text-slate-600">← 홈</Link>
        <h1 className="text-lg font-bold">스테이지</h1>
        <span className="w-10" />
      </header>
      {([1, 2, 3, 4, 5, 6] as Level[]).map((L) => (
        <section key={L}>
          <h2 className="mb-2 text-sm font-bold text-indigo-900">{LEVEL_TITLES[L]}</h2>
          <div className="grid grid-cols-5 gap-2">
            {stages.filter((n) => stageLevel(n) === L).map((n) => {
              const open = isStageOpen(p, n);
              const st = p.stageStars[n];
              const body = (
                <>
                  <span className="text-xs text-slate-500">LV.</span>
                  <span className="text-lg font-bold leading-none">{n}</span>
                  <span className="text-[0.65rem] text-amber-500">{open ? (st ? starText(st) : '') : '🔒'}</span>
                </>
              );
              const cls = 'flex aspect-square flex-col items-center justify-center gap-0.5 rounded-xl border';
              return open ? (
                <Link key={n} href={`/stages/${n}`} className={`${cls} border-slate-200 bg-white active:bg-slate-50`} aria-label={`LV.${n}${st ? `, 별 ${st}개` : ''}`}>
                  {body}
                </Link>
              ) : (
                <div key={n} className={`${cls} border-transparent bg-slate-100 text-slate-400`} aria-label={`LV.${n}, 잠김`}>
                  {body}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
