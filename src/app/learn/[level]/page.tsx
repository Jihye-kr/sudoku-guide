'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Board, stepMarks } from '@/components/Board';
import { Game } from '@/components/Game';
import { guidedExample, LESSONS } from '@/content/lessons';
import { applyStep, computeCandidates, parse } from '@/engine/board';
import { mulberry32, shuffle } from '@/engine/generator';
import { LEVEL_OF } from '@/engine/solver';
import type { Level } from '@/engine/types';
import { levelPuzzles } from '@/game/bank';
import { isLevelOpen, loadProgress, recordLevel, saveProgress } from '@/game/progress';

const PRACTICE = 5;
type Phase = 'intro' | 'example' | 'ready' | 'practice' | 'cleared';

// 예제에서 이 레벨 기법이 처음 쓰이는 순간을 그림으로 보여준다.
function Figure({ level }: { level: Level }) {
  const fig = useMemo(() => {
    const p = levelPuzzles(level)[0];
    const { start, steps } = guidedExample(p.puzzle, p.solution, level);
    const grid = parse(start);
    for (const s of steps.slice(0, -1)) grid[s.cell] = s.digit;
    const last = steps.at(-1)!.steps;
    const from = last.findIndex((s) => LEVEL_OF[s.technique] === level);
    // 그 기법 앞의 후보 제거를 반영해야 그림이 기법과 맞는다.
    let cands = computeCandidates(grid);
    for (const st of last.slice(0, from)) cands = applyStep(grid, cands, st).cands;
    return { grid, given: parse(p.puzzle), cands, marks: stepMarks(last.slice(from), 3) };
  }, [level]);
  return (
    <div className="mx-auto w-full max-w-[20rem]">
      <Board grid={fig.grid} given={(c) => fig.given[c] !== 0} marks={level >= 3 ? fig.cands : undefined} {...fig.marks} />
      <p className="mt-1 text-center text-xs text-slate-500">노란 칸이 근거, 초록 칸이 답, 빨간 줄은 지울 후보예요.</p>
    </div>
  );
}

export default function LessonPage() {
  const L = Number(useParams<{ level: string }>().level) as Level;
  const router = useRouter();
  const valid = [1, 2, 3, 4, 5, 6].includes(L);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('intro');
  const [step, setStep] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (!valid || !isLevelOpen(loadProgress(), L)) return router.replace('/learn');
    // 연습 문제 순서는 클라이언트에서만 섞는다(서버 렌더와 어긋나지 않게).
    setOrder(shuffle(levelPuzzles(L).slice(1).map((_, i) => i + 1), mulberry32(Date.now())).slice(0, PRACTICE));
    setPhase('intro');
    setStep(0);
    setDone(0);
    setReady(true);
  }, [L, valid, router]);

  const example = useMemo(() => {
    if (!valid) return null;
    const p = levelPuzzles(L)[0];
    return { ...guidedExample(p.puzzle, p.solution, L), solution: p.solution };
  }, [L, valid]);

  if (!ready || !example) return null;
  const lesson = LESSONS[L];
  const btn = 'rounded-lg bg-indigo-700 px-4 py-3 text-center font-medium text-white active:bg-indigo-800';

  const solved = () => {
    const n = done + 1;
    setDone(n);
    if (n === PRACTICE) {
      saveProgress(recordLevel(loadProgress(), L));
      setPhase('cleared');
    }
  };

  return (
    <>
      <header className="flex items-center justify-between">
        <Link href="/learn" className="text-sm text-slate-600">← 배우기</Link>
        <h1 className="text-lg font-bold">레벨 {L} · {lesson.title}</h1>
        <span className="w-10 text-right text-sm text-slate-500">{phase === 'practice' ? `${done + 1}/${PRACTICE}` : ''}</span>
      </header>

      {phase === 'intro' && (
        <article className="flex flex-col gap-4">
          {lesson.paragraphs.map((t) => <p key={t} className="leading-relaxed">{t}</p>)}
          <Figure level={L} />
          <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">💡 {lesson.tip}</p>
          <button type="button" className={btn} onClick={() => setPhase('example')}>같이 풀어보기 →</button>
        </article>
      )}

      {phase === 'example' && (
        <>
          <p className="text-sm text-slate-600">노란 칸을 누르고 알맞은 숫자를 넣어 보세요. ({step + 1}/{example.steps.length})</p>
          <Game
            puzzle={example.start}
            solution={example.solution}
            hintLimit={null}
            guide={example.steps[step]}
            onGuideDone={() => (step + 1 < example.steps.length ? setStep(step + 1) : setPhase('ready'))}
          />
        </>
      )}

      {phase === 'ready' && (
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-lg font-bold">잘했어요!</p>
          <p>이제 직접 풀어볼까요? 연습 문제 {PRACTICE}개를 풀면 이 레벨을 통과해요. 막히면 힌트를 마음껏 써도 돼요.</p>
          <button type="button" className={btn} onClick={() => setPhase('practice')}>연습 시작 →</button>
        </section>
      )}

      {phase === 'practice' && (() => {
        const p = levelPuzzles(L)[order[done]];
        return (
          <>
            <p className="text-sm text-slate-600">연습 {done + 1}/{PRACTICE}</p>
            <Game key={p.id} puzzle={p.puzzle} solution={p.solution} hintLimit={null} onDone={solved} />
          </>
        );
      })()}

      {phase === 'cleared' && (
        <section className="flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center" aria-live="polite">
          <p className="text-2xl">🎉</p>
          <p className="text-lg font-bold">{L === 6 ? '모든 기법을 배웠어요!' : `레벨 ${L + 1}${L + 1 === 3 || L + 1 === 6 ? '이' : '가'} 열렸어요`}</p>
          {L < 6 ? (
            <Link href={`/learn/${L + 1}`} className={btn}>레벨 {L + 1} 배우기 →</Link>
          ) : (
            <Link href="/stages" className={btn}>스테이지 도전하기 →</Link>
          )}
          <Link href="/learn" className="text-sm text-slate-600">레벨 지도로</Link>
        </section>
      )}
    </>
  );
}
