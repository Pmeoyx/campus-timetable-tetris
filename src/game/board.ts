import { DAYS, PIECE_MAP, ROWS } from "../data/catalog";
import type { ActivePiece, CellOffset, Placement } from "../types";

export interface BoardCellState {
  ids: string[];
  isConflict: boolean;
}

export type Board = BoardCellState[][];

export function emptyBoard(): Board {
  return Array.from({ length: DAYS }, () =>
    Array.from({ length: ROWS }, () => ({ ids: [] as string[], isConflict: false }))
  );
}

export function shapeOf(placement: Pick<Placement, "key" | "isFree">): CellOffset[] {
  if (placement.isFree) return [{ row: 0, col: 0 }];
  return PIECE_MAP[placement.key]?.shape ?? [{ row: 0, col: 0 }];
}

export function placementCells(placement: Placement): Array<{ day: number; row: number }> {
  return shapeOf(placement).map((cell) => ({
    day: placement.day,
    row: placement.row + cell.row,
  }));
}

export function buildBoard(placements: Placement[]): Board {
  const board = emptyBoard();
  for (const placement of placements) {
    for (const cell of placementCells(placement)) {
      if (cell.day < 0 || cell.day >= DAYS) continue;
      if (cell.row < 0 || cell.row >= ROWS) continue;
      const target = board[cell.day][cell.row];
      target.ids.push(placement.id);
      if (placement.isConflict) target.isConflict = true;
    }
  }
  return board;
}

export function pieceWidth(active: ActivePiece): number {
  const offsets = active.def.shape.map((c) => c.col);
  return Math.max(...offsets) + 1;
}

export function pieceHeight(active: ActivePiece): number {
  const offsets = active.def.shape.map((c) => c.row);
  return Math.max(...offsets) + 1;
}

export function activeCells(active: ActivePiece): Array<{ day: number; row: number }> {
  return active.def.shape.map((cell) => ({
    day: active.day + cell.col,
    row: active.row + cell.row,
  }));
}

export interface OverlapInfo {
  slots: number[];
  existingNames: string[];
  groupCount: number;
}

/** 计算当前下落方块与已有课表的重叠情况，按相邻时段分组 */
export function findOverlap(
  board: Board,
  active: ActivePiece,
  placements: Placement[]
): OverlapInfo {
  const byId = new Map(placements.map((p) => [p.id, p]));
  const hitSlots = new Set<number>();
  const names = new Set<string>();

  for (const cell of activeCells(active)) {
    if (cell.row < 0 || cell.row >= ROWS) continue;
    if (cell.day < 0 || cell.day >= DAYS) continue;
    const target = board[cell.day][cell.row];
    if (target.ids.length > 0) {
      hitSlots.add(cell.row);
      target.ids.forEach((id) => {
        const item = byId.get(id);
        if (item) names.add(item.name);
      });
    }
  }

  const sorted = [...hitSlots].sort((a, b) => a - b);
  let groupCount = 0;
  let prev = Number.NaN;
  for (const slot of sorted) {
    if (Number.isNaN(prev) || slot !== prev + 1) groupCount += 1;
    prev = slot;
  }

  return { slots: sorted, existingNames: [...names], groupCount };
}

export function occupancyRate(board: Board): number {
  let filled = 0;
  for (let d = 0; d < DAYS; d += 1) {
    for (let r = 0; r < ROWS; r += 1) {
      if (board[d][r].ids.length > 0) filled += 1;
    }
  }
  return filled / (DAYS * ROWS);
}
