export const SOLVED =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
export const blank = (s: string, cells: number[]) =>
  s.split('').map((c, i) => (cells.includes(i) ? '0' : c)).join('');
// 모든 칸이 비고 후보가 1~9 전부인 상태에서 일부 칸 후보만 지정
export const ALL = 0b1111111110;
export const mask = (...ds: number[]) => ds.reduce((m, d) => m | (1 << d), 0);
export const emptyWith = (over: Record<number, number[]>) => {
  const grid: number[] = Array(81).fill(0);
  const cands: number[] = Array(81).fill(ALL);
  for (const [c, ds] of Object.entries(over)) cands[+c] = mask(...ds);
  return { grid, cands };
};
