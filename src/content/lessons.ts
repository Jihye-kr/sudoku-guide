import { TECHNIQUE_NAMES } from '@/engine/hint';
import { LEVEL_OF } from '@/engine/solver';
import type { Level, Step, TechniqueId } from '@/engine/types';
import { LEVEL_TITLES } from '@/game/bank';
import { rulesFor } from '@/game/rules';

export type Lesson = { level: Level; title: string; summary: string; techniques: TechniqueId[]; paragraphs: string[]; tip: string };

const lesson = (level: Level, summary: string, techniques: TechniqueId[], paragraphs: string[], tip: string): Lesson =>
  ({ level, title: LEVEL_TITLES[level], summary, techniques, paragraphs, tip });

export const LESSONS: Record<Level, Lesson> = {
  1: lesson(1, '줄이나 상자에 빈칸이 하나만 남으면, 빠진 숫자가 답이에요', ['full-house'], [
    '작은 판부터 시작해요. 4×4 판은 행·열·굵은 선으로 나뉜 2×2 상자마다 1부터 4까지의 숫자가 한 번씩 들어가도록 채우는 퍼즐이에요. 6×6을 거쳐 9×9 판까지 차근차근 넓혀 가요.',
    '어떤 행이나 열, 상자에 빈칸이 딱 하나 남았다면 그 칸에는 아직 없는 숫자 하나만 들어갈 수 있어요. 이것이 \'마지막 남은 칸\'이에요.',
    '빈칸이 하나뿐인 줄이나 상자를 찾고, 판에 쓰는 숫자 중 빠진 숫자를 세어 보세요.',
  ], '숫자가 많이 찬 줄부터 살펴보면 빨리 찾을 수 있어요.'),
  2: lesson(2, '숫자 하나가 들어갈 자리가 한 곳뿐이면, 거기가 답이에요', ['hidden-single'], [
    '이번에는 숫자 하나를 정해 놓고 봐요. 예를 들어 숫자 5가 어떤 상자에 아직 없다면, 그 상자 안에서 5가 들어갈 수 있는 칸을 찾아요.',
    '같은 행이나 열에 이미 5가 있는 칸에는 5가 못 들어가요. 그렇게 빼고 나서 한 칸만 남으면 그 칸이 5의 자리예요. 그 칸에 다른 숫자도 들어갈 수 있어 보여도 상관없어요. 5가 갈 곳이 거기뿐이니까요.',
    '상자뿐 아니라 행이나 열에서도 똑같이 찾을 수 있어요. 이것이 \'숨은 싱글\'이에요.',
  ], '판에 많이 나온 숫자부터 하나씩 골라 상자마다 확인해 보세요.'),
  3: lesson(3, '한 칸에 들어갈 수 있는 숫자가 하나뿐이면, 그게 답이에요', ['naked-single'], [
    '이번에는 칸 하나를 정해 놓고 봐요. 그 칸이 속한 행, 열, 상자에 이미 있는 숫자를 모두 빼면 그 칸에 들어갈 수 있는 숫자가 남아요. 이것을 \'후보\'라고 해요.',
    '후보가 딱 하나만 남으면 그 숫자가 정답이에요. 이것이 \'외톨이 후보\'예요.',
    '후보를 칸에 작게 적어 두는 것을 \'메모\'라고 해요. 메모 버튼으로 직접 적거나 \'자동 후보\'를 켜서 후보를 보면서 풀 수 있어요.',
  ], '빈칸이 적은 행·열·상자가 겹치는 칸부터 후보를 세어 보세요.'),
  4: lesson(4, '두 칸이 두 숫자를 나눠 가지면, 다른 칸에서 그 숫자를 지워요', ['naked-pair', 'hidden-pair', 'naked-triple', 'hidden-triple'], [
    '이제는 숫자를 바로 넣는 대신 후보를 지우는 방법을 배워요. 후보가 줄면 앞에서 배운 방법으로 다시 숫자를 찾을 수 있어요.',
    '\'짝\': 한 행에서 두 칸의 후보가 똑같이 3과 7 두 개뿐이라면, 3과 7은 그 두 칸이 나눠 가져요. 그래서 같은 행의 다른 칸에서는 3과 7을 지울 수 있어요. 세 칸이 세 숫자를 나눠 가지면 \'세쌍\'이에요.',
    '\'숨은 짝\': 반대로 한 상자에서 숫자 4와 9가 들어갈 수 있는 칸이 같은 두 칸뿐이라면, 그 두 칸은 4와 9의 자리예요. 그래서 그 두 칸의 다른 후보는 지울 수 있어요. 숫자가 세 개면 \'숨은 세쌍\'이에요.',
  ], '자동 후보를 켜고, 후보가 두 개뿐인 칸끼리 짝을 찾아보세요.'),
  5: lesson(5, '상자와 줄이 겹치는 곳에 숫자가 몰리면, 바깥에서 지워요', ['pointing', 'box-line'], [
    '\'포인팅\': 한 상자 안에서 숫자 6이 들어갈 수 있는 칸이 모두 한 행에 몰려 있다면, 6은 그 상자의 그 행 어딘가에 들어가요. 그래서 같은 행의 상자 밖 칸에서는 6을 지울 수 있어요.',
    '\'박스-줄\': 반대로 한 행에서 숫자 6이 들어갈 수 있는 칸이 모두 한 상자 안에 있다면, 그 상자의 다른 칸에서는 6을 지울 수 있어요.',
    '두 방법 모두 상자와 줄이 겹치는 부분을 보는 거예요. 열에서도 똑같이 쓸 수 있어요.',
  ], '숫자 하나를 골라, 상자 안에서 그 숫자의 후보가 한 줄에 몰려 있는지 보세요.'),
  6: lesson(6, '숫자의 자리를 짝지어 보면, 멀리 있는 칸의 후보도 지울 수 있어요', ['x-wing', 'xy-wing'], [
    '\'X-윙\': 숫자 2가 두 행에서 각각 딱 두 칸에만 들어갈 수 있고 그 칸들이 같은 두 열에 있다면, 네 칸이 직사각형을 이뤄요. 2는 마주 보는 두 꼭짓점에 들어가니까 그 두 열의 다른 칸에서는 2를 지울 수 있어요.',
    '\'XY-윙\': 후보가 1, 2인 칸이 있고, 이 칸과 같은 줄이나 상자에 있는 두 칸의 후보가 각각 1, 3과 2, 3이라고 해 봐요. 가운데 칸이 1이든 2든 두 칸 중 하나는 반드시 3이 돼요. 그래서 그 두 칸을 함께 보는 칸에서는 3을 지울 수 있어요.',
    '가장 어려운 기법이에요. 그림과 예제를 천천히 따라 해 보세요.',
  ], '자동 후보를 켜고, 후보가 두 개뿐인 칸들 사이의 관계를 살펴보세요.'),
};

export type GuidedStep = { cell: number; digit: number; text: string; steps: Step[] };

// 판 크기에 맞는 힌트를 반복해 숫자를 하나씩 확정하며, 처음으로 level 기법이 쓰인 확정까지의 목록을 돌려준다.
export function guidedSteps(puzzle: string, solution: string, level: Level): GuidedStep[] {
  const rules = rulesFor(puzzle);
  const grid = rules.parse(puzzle);
  const sol = rules.parse(solution);
  const out: GuidedStep[] = [];
  for (;;) {
    const r = rules.hint(grid, sol);
    if (r.kind !== 'steps') return out; // 은행 퍼즐이면 오지 않는다
    const { cell, digit } = r.steps.at(-1)!.placement!;
    const lines = rules.hintText(r, 3).split('\n');
    const text = r.steps.map((s, i) => `[${TECHNIQUE_NAMES[s.technique]}] ${lines[i]}`).join('\n');
    out.push({ cell, digit, text, steps: r.steps });
    grid[cell] = digit;
    if (r.steps.some((s) => LEVEL_OF[s.technique] === level)) return out;
  }
}

// 예제는 마지막 몇 걸음만 따라 한다. 앞 걸음은 미리 채운 판에서 시작한다.
export function guidedExample(puzzle: string, solution: string, level: Level, follow = 3) {
  const all = guidedSteps(puzzle, solution, level);
  const cut = Math.max(0, all.length - follow);
  const start = [...puzzle];
  for (const s of all.slice(0, cut)) start[s.cell] = String(s.digit);
  return { start: start.join(''), steps: all.slice(cut) };
}
