'use client';

import Link from '@/components/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Board, stepMarks } from '@/components/Board';
import { Game } from '@/components/Game';
import { useAccount } from '@/components/account';
import { SaveNote, useSave } from '@/components/save';
import { BackBar, btn, Chip, Icon, Modal, Presence } from '@/components/ui';
import { guidedExample, LESSONS } from '@/content/lessons';
import { applyStep } from '@/engine/board';
import { mulberry32, type Puzzle } from '@/engine/generator';
import { LEVEL_OF } from '@/engine/solver';
import type { Level } from '@/engine/types';
import { examplePuzzle, practiceSet } from '@/game/bank';
import { rulesFor } from '@/game/rules';
import { isLevelOpen } from '@/game/progress';

const PRACTICE = 5;
type Phase = 0 | 1 | 2; // ① 설명 ② 같이 풀기 ③ 연습
// 마지막 글자에 받침이 있으면 '이', 없으면 '가'
const iGa = (word: string) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 ? '이' : '가';
};

// 예제에서 이 레벨 기법이 처음 쓰이는 순간을 그림으로 보여준다.
function Figure({ level }: { level: Level }) {
  const fig = useMemo(() => {
    const p = examplePuzzle(level);
    const rules = rulesFor(p.puzzle);
    const { start, steps } = guidedExample(p.puzzle, p.solution, level);
    const grid = rules.parse(start);
    for (const s of steps.slice(0, -1)) grid[s.cell] = s.digit;
    const last = steps.at(-1)!.steps;
    const from = last.findIndex((s) => LEVEL_OF[s.technique] === level);
    // 그 기법 앞의 후보 제거를 반영해야 그림이 기법과 맞는다.
    let cands = rules.candidates(grid);
    if (level >= 3) for (const st of last.slice(0, from)) cands = applyStep(grid, cands, st).cands;
    return { grid, given: rules.parse(p.puzzle), cands, marks: stepMarks(last.slice(from), 3) };
  }, [level]);
  return (
    <figure className="flex flex-col items-center gap-2 rounded-xl bg-surface p-4 shadow-card">
      <div className="w-full max-w-[280px]">
        <Board grid={fig.grid} given={(c) => fig.given[c] !== 0} marks={level >= 3 ? fig.cands : undefined} {...fig.marks} />
      </div>
      <figcaption className="text-center text-caption text-muted">노란 칸이 근거, 초록 칸이 답, 빨간 줄은 지울 후보예요</figcaption>
    </figure>
  );
}

export default function LessonPage() {
  const L = Number(useParams<{ level: string }>().level) as Level;
  const router = useRouter();
  const account = useAccount();
  const accountRef = useRef(account);
  accountRef.current = account;
  const solvedRef = useRef<{ id: string; board: string }[]>([]);
  const valid = [1, 2, 3, 4, 5, 6].includes(L);
  const [ready, setReady] = useState(false);
  const [cleared, setCleared] = useState(false); // 이미 통과한 레벨이면 탭을 자유롭게 오간다
  const [phase, setPhase] = useState<Phase>(0);
  const [reachedPhase, setReachedPhase] = useState<Phase>(0);
  const [step, setStep] = useState(0);
  const [set, setSet] = useState<Puzzle[]>([]);
  const [done, setDone] = useState(0);
  const { save, run, retry, reset } = useSave();
  const ex = useSave(); // 같이 풀기 완료 저장(연습 통과 저장과 따로)
  const exReset = ex.reset;
  const [modal, setModal] = useState<'example' | 'next' | 'cleared' | null>(null);
  const modalRef = useRef(modal);
  modalRef.current = modal;

  useEffect(() => {
    if (!account.ready) return;
    // 통과/다음 화면이 떠 있는 동안 로그인 상태가 바뀌어도 초기화하지 않는다
    if (modalRef.current) return;
    const p = accountRef.current.progress;
    if (!valid || !isLevelOpen(p, L)) return router.replace('/learn');
    // 연습 문제 순서는 클라이언트에서만 섞는다(서버 렌더와 어긋나지 않게).
    setSet(practiceSet(L, mulberry32(Date.now())));
    setCleared(p.learnCleared.includes(L));
    setPhase(0);
    setReachedPhase(0);
    setStep(0);
    setDone(0);
    solvedRef.current = [];
    setModal(null);
    reset();
    exReset();
    setReady(true);
  }, [L, valid, router, account.ready, reset, exReset]);

  const example = useMemo(() => {
    if (!valid) return null;
    const p = examplePuzzle(L);
    return { ...guidedExample(p.puzzle, p.solution, L), solution: p.solution };
  }, [L, valid]);

  if (!ready || !example) return null;
  const lesson = LESSONS[L];
  const go = (ph: Phase) => {
    setPhase(ph);
    if (ph > reachedPhase) setReachedPhase(ph);
    setModal(null);
  };
  const solved = (id: string, board: string) => {
    const n = done + 1;
    solvedRef.current.push({ id, board });
    if (n === PRACTICE) {
      const s = solvedRef.current;
      // 통과 화면은 바로 보여주고, 저장 결과는 그 안에 붙인다. 다음 레벨은 저장된 뒤에만 연다.
      setModal('cleared');
      run(() => accountRef.current.recordLevel(L, s.map((x) => x.id), s.map((x) => x.board)), () => setCleared(true));
    } else setModal('next');
  };
  const tabs = ['① 설명', `② 같이 풀기${phase === 1 ? ` ${step + 1}/${example.steps.length}` : ''}`, `③ 연습 ${done}/${PRACTICE}`];

  return (
    <>
      <BackBar href="/learn" title={`레벨 ${L} · ${lesson.title}`} />
      <main className="flex flex-1 flex-col gap-3 px-4 pb-6">
        <nav aria-label="레벨 단계" className="flex rounded-md bg-sunken p-1">
          {tabs.map((t, i) => {
            const can = cleared || account.progress.examplesDone.includes(L) || i <= reachedPhase;
            return (
              <button key={i} type="button" disabled={!can} onClick={() => go(i as Phase)} aria-current={phase === i ? 'step' : undefined}
                className={`min-h-11 flex-1 rounded-sm text-caption transition-colors duration-[120ms] ${phase === i ? 'bg-surface font-bold text-plum-800 shadow-card' : 'text-plum-800 disabled:opacity-40'}`}>
                {t}
              </button>
            );
          })}
        </nav>

        <div key={phase === 2 ? `2-${done}` : phase} className="anim-in flex flex-col gap-3">
        {phase === 0 && (
          <article className="flex flex-col gap-4">
            <h1 className="font-display text-title">{lesson.summary}</h1>
            <Figure level={L} />
            {lesson.paragraphs.map((t) => <p key={t} className="text-base leading-relaxed">{t}</p>)}
            <p className="flex gap-2 rounded-lg bg-accent p-3 text-sm text-plum-800"><Icon name="tip" size={20} />{lesson.tip}</p>
            <button type="button" className={btn.primary} onClick={() => go(1)}>같이 풀어보기 <Icon name="arrow" size={20} /></button>
          </article>
        )}

        {phase === 1 && (
          <Game
            puzzle={example.start}
            solution={example.solution}
            hintLimit={null}
            guide={example.steps[step]}
            guideTitle={`${step + 1} / ${example.steps.length} · 노란 칸에 알맞은 숫자를 넣어 보세요`}
            onGuideDone={() => {
              if (step + 1 < example.steps.length) return setStep(step + 1);
              // 같이 풀기를 마치면 다음 레벨이 열린다(서버는 여러 번 불러도 같다)
              setModal('example');
              ex.run(() => accountRef.current.markExample(L));
            }}
          />
        )}

        {phase === 2 && (() => {
          const p = set[Math.min(done, PRACTICE - 1)];
          return (
            <Game
              key={`${p.id}-${done}`}
              puzzle={p.puzzle}
              solution={p.solution}
              hintLimit={null}
              onDone={(r) => solved(p.id, r.board)}
              status={() => (
                <div className="flex items-center justify-between gap-2">
                  <Chip>레벨 {L} · {lesson.title}</Chip>
                  <span className="flex items-center gap-2 text-caption text-plum-800">
                    <span>연습 <b>{Math.min(done + 1, PRACTICE)}</b>/{PRACTICE}</span>
                    <span aria-hidden className="flex gap-1">
                      {Array.from({ length: PRACTICE }, (_, i) => <i key={i} className={`h-1.5 w-3 rounded-full transition-colors duration-200 ${i < done ? 'bg-brand' : 'bg-sunken'}`} />)}
                    </span>
                  </span>
                </div>
              )}
            />
          );
        })()}
        </div>
      </main>

      <Presence show={modal === 'example'}>{modal === 'example' && (
        <Modal label="같이 풀기 완료">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent text-plum-800"><Icon name="check" size={28} /></span>
          <h2 className="font-display text-display text-brand-strong">잘했어요!</h2>
          {L < 6 && ex.save.status === 'ok' && <p className="text-sm leading-relaxed"><b>레벨 {L + 1} &apos;{LESSONS[(L + 1) as Level].title}&apos;</b>{iGa(LESSONS[(L + 1) as Level].title)} 열렸어요.</p>}
          <p className="text-sm leading-relaxed">이제 직접 풀어볼까요? 연습 문제 {PRACTICE}개를 풀면 이 레벨을 통과해요. 막히면 힌트를 마음껏 써도 돼요.</p>
          <SaveNote save={ex.save} retry={ex.retry} label="같이 풀기" />
          <button type="button" className={btn.primary} onClick={() => go(2)}>연습 시작 <Icon name="arrow" size={20} /></button>
        </Modal>
      )}</Presence>
      <Presence show={modal === 'next'}>{modal === 'next' && (
        <Modal label="연습 문제 완료">
          <h2 className="font-display text-display text-brand-strong">연습 {done + 1}/{PRACTICE} 완료</h2>
          <p className="text-sm text-muted">{PRACTICE - done - 1}문제 남았어요</p>
          <button type="button" className={btn.primary} onClick={() => { setDone(done + 1); setModal(null); }}>다음 문제 <Icon name="arrow" size={20} /></button>
        </Modal>
      )}</Presence>
      <Presence show={modal === 'cleared'}>{modal === 'cleared' && (
        <Modal label="레벨 통과">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accent text-plum-800"><Icon name="party" size={28} /></span>
          <h2 className="font-display text-display text-brand-strong">레벨 {L} 통과!</h2>
          <p className="text-sm leading-relaxed">
            연습 {PRACTICE}문제를 모두 풀었어요.
            <br />
            {L < 6 ? <><b>레벨 {L + 1} &apos;{LESSONS[(L + 1) as Level].title}&apos;</b>{iGa(LESSONS[(L + 1) as Level].title)} 열렸어요.</> : <b>모든 기법을 배웠어요!</b>}
          </p>
          <SaveNote save={save} retry={retry} label="첫 통과" />
          {L < 6 ? (
            save.status === 'ok' ? <Link href={`/learn/${L + 1}`} className={btn.primary}>레벨 {L + 1} 시작하기</Link>
              : <button type="button" disabled className={btn.primary}>레벨 {L + 1} 시작하기</button>
          ) : (
            <Link href="/stages" className={btn.primary}>스테이지 LV.81+ 도전하기</Link>
          )}
          <Link href="/learn" className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-plum-800 underline underline-offset-4">배우기 지도로</Link>
        </Modal>
      )}</Presence>
    </>
  );
}
