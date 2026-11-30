export type Grid = number[]; // 길이 81, 0 = 빈칸, 칸 번호 = row*9+col
export type Cands = number[]; // 길이 81, 비트 d(1..9) = 후보 d, 채워진 칸은 0
export type UnitKind = 'row' | 'col' | 'box';
export type Unit = { kind: UnitKind; index: number; cells: number[] };
export type TechniqueId =
  | 'full-house' | 'hidden-single' | 'naked-single'
  | 'naked-pair' | 'hidden-pair' | 'naked-triple' | 'hidden-triple'
  | 'pointing' | 'box-line' | 'x-wing' | 'xy-wing';
export type Level = 1 | 2 | 3 | 4 | 5 | 6;
export type CellDigit = { cell: number; digit: number };
export type Step = {
  technique: TechniqueId;
  units: Unit[]; // 봐야 할 영역 (힌트 1단계)
  cells: number[]; // 근거가 되는 칸
  placement?: CellDigit; // 값 확정
  eliminations?: CellDigit[]; // 후보 제거
  digits?: number[]; // 짝·세쌍을 이루는 숫자
};
export type Finder = (grid: Grid, cands: Cands) => Step | null;
