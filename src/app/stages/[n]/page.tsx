'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Game } from '@/components/Game';
import { BackBar, Badge, btn, Chip, Icon, Modal, Stars } from '@/components/ui';
import type { Level } from '@/engine/types';
import { LEVEL_TITLES, STAGE_COUNT, stageLevel, stagePuzzle } from '@/game/bank';
import { isStageOpen, loadProgress, markNotice, noticeFor, recordStage, saveProgress } from '@/game/progress';

type Result = { stars: 1 | 2 | 3; mistakes: number; hintsUsed: number };

const nextTip = (r: Result) =>
  r.stars === 3 ? '틀린 숫자도 힌트도 없이 풀었어요!'
  : r.stars === 2 ? '틀린 숫자 없이 풀었어요! 힌트 없이 풀면 별 3개를 받을 수 있어요.'
  : '다 풀었어요! 틀린 숫자 없이 풀면 별 2개를 받을 수 있어요.';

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
  const L = stageLevel(n);

  return (
    <>
      <BackBar href="/stages" />
      <main className="flex flex-1 flex-col px-4 pb-6">
        <Game
          key={`${n}-${attempt}`}
          puzzle={puzzle.puzzle}
          solution={puzzle.solution}
          hintLimit={3}
          onDone={onDone}
          tools={['hint', 'memo', 'erase', 'undo']}
          status={({ mistakes, hintsUsed }) => (
            <div className="flex items-center justify-between gap-2">
              <Chip>LV.{n} · {LEVEL_TITLES[L]}</Chip>
              {/* 틀리거나 힌트를 쓰면 잃은 별이 바로 흐려진다 */}
              <Stars n={mistakes ? 1 : hintsUsed ? 2 : 3} size={20} />
            </div>
          )}
          footnote={({ hintsLeft }) => (
            <p className="text-center text-caption text-muted">
              {hintsLeft ? `힌트 ${hintsLeft}번 남았어요 · 힌트를 쓰면 별 3개는 받을 수 없어요` : '힌트를 다 썼어요'}
            </p>
          )}
        />
      </main>

      {notice !== null && (
        <Modal label="안 배운 기법 안내">
          <span className="self-center"><Badge tone="danger">안 배운 기법</Badge></span>
          <h2 className="font-num text-display font-black text-brand-strong">LV.{n}</h2>
          <p className="text-sm leading-relaxed">
            여기부터는 <b>&apos;{LEVEL_TITLES[notice]}&apos;</b> 기법이 필요해요.
            <br />
            먼저 배우고 오면 훨씬 쉬워요.
          </p>
          <Link href={`/learn/${notice}`} onClick={seen} className={btn.primary}>배우러 가기 <Icon name="arrow" size={20} /></Link>
          <button type="button" onClick={() => { seen(); setNotice(null); }} className={btn.line}>그냥 도전하기</button>
        </Modal>
      )}

      {result && (
        <div role="dialog" aria-modal aria-label={`LV.${n} 클리어`} className="fixed inset-0 z-40 overflow-y-auto bg-bg">
          <div className="mx-auto flex min-h-full max-w-[480px] flex-col items-center gap-3 px-6 pt-20 pb-10 text-center">
            <Stars n={result.stars} size={52} />
            <h2 className="font-display text-[34px] leading-tight text-brand-strong">LV.{n} 클리어</h2>
            <p className="text-sm leading-relaxed">{nextTip(result)}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Chip>오답 {result.mistakes} · 힌트 {result.hintsUsed}</Chip>
              {best && best > result.stars && <Chip>최고 기록 별 {best}개</Chip>}
            </div>
            <div className="flex-1" />
            {n < STAGE_COUNT ? (
              <Link href={`/stages/${n + 1}`} className={`${btn.primary} w-full`}>다음 스테이지 · LV.{n + 1}</Link>
            ) : (
              <Link href="/stages" className={`${btn.primary} w-full`}>스테이지 지도로</Link>
            )}
            <button type="button" onClick={() => { setResult(null); setAttempt((a) => a + 1); }} className={`${btn.line} w-full`}>다시 하기</button>
          </div>
        </div>
      )}
    </>
  );
}
