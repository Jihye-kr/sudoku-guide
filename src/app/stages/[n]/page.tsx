'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Game } from '@/components/Game';
import type { Level } from '@/engine/types';
import { LEVEL_TITLES, STAGE_COUNT, stagePuzzle } from '@/game/bank';
import { isStageOpen, loadProgress, markNotice, noticeFor, recordStage, saveProgress, starText } from '@/game/progress';

type Result = { stars: 1 | 2 | 3; mistakes: number; hintsUsed: number };

export default function StagePage() {
  const n = Number(useParams<{ n: string }>().n);
  const router = useRouter();
  const valid = Number.isInteger(n) && n >= 1 && n <= STAGE_COUNT;
  const [ready, setReady] = useState(false);
  const [best, setBest] = useState<number | undefined>();
  const [notice, setNotice] = useState<Level | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    const p = loadProgress();
    if (!valid || !isStageOpen(p, n)) return router.replace('/stages');
    setNotice(noticeFor(p, n));
    setBest(p.stageStars[n]);
    setResult(null);
    setReady(true);
  }, [n, valid, router]);

  const onDone = useCallback(
    (r: Result) => {
      const p = recordStage(loadProgress(), n, r.stars);
      saveProgress(p);
      setBest(p.stageStars[n]);
      setResult(r);
    },
    [n],
  );

  // 안내는 버튼을 눌렀을 때 본 것으로 저장한다(effect에서 저장하면 StrictMode의 두 번 실행에 안내가 사라진다).
  const seen = () => notice !== null && saveProgress(markNotice(loadProgress(), notice));

  if (!ready) return null;
  const puzzle = stagePuzzle(n);

  return (
    <>
      <header className="flex items-center justify-between">
        <Link href="/stages" className="text-sm text-slate-600">← 스테이지</Link>
        <h1 className="text-lg font-bold">LV.{n}</h1>
        <span className="text-amber-500" aria-label={`최고 기록 별 ${best ?? 0}개`}>{starText(best ?? 0)}</span>
      </header>

      {notice !== null ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="leading-relaxed">
            이 스테이지는 <b>&apos;{LEVEL_TITLES[notice]}&apos;</b> 기법이 필요해요.
          </p>
          <div className="mt-4 flex gap-2">
            <Link href={`/learn/${notice}`} onClick={seen} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white">배우러 가기 →</Link>
            <button type="button" onClick={() => { seen(); setNotice(null); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm">그냥 도전하기</button>
          </div>
        </section>
      ) : (
        <>
          {result && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center" aria-live="polite">
              <p className="text-3xl text-amber-500">{starText(result.stars)}</p>
              <p className="mt-1 text-sm text-slate-700">
                다 풀었어요! 오답 {result.mistakes} · 힌트 {result.hintsUsed}
              </p>
              <div className="mt-3 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => { setResult(null); setAttempt((a) => a + 1); }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm"
                >
                  다시 하기
                </button>
                {n < STAGE_COUNT ? (
                  <Link href={`/stages/${n + 1}`} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white">다음 스테이지 →</Link>
                ) : (
                  <Link href="/stages" className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white">스테이지 목록 →</Link>
                )}
              </div>
            </section>
          )}
          <Game key={`${n}-${attempt}`} puzzle={puzzle.puzzle} solution={puzzle.solution} hintLimit={3} onDone={onDone} />
        </>
      )}
    </>
  );
}
