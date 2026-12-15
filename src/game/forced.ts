import { PIECES } from "../data/catalog";
import { buildBoard } from "./board";
import { createRng, pick, randInt } from "./rng";
import type { Placement, WeekInfo } from "../types";

/**
 * 教务处强制排课：上周缺多少学分，本周开局就预排总学分相同的固定课程。
 * 位置、学分、课程内容都由本周种子随机生成，保证可复现。
 */
export function generateForcedPlacements(week: WeekInfo): Placement[] {
  const total = week.forcedCredits ?? 0;
  if (total <= 0) return [];
  const rng = createRng(`forced-${week.seed}`);
  const pool = PIECES.filter((p) => p.credits > 0);
  const placements: Placement[] = [];
  let remaining = total;
  let guard = 0;

  while (remaining > 0 && guard < 80) {
    guard += 1;
    const def = pick(rng, pool);
    const maxCredit = Math.min(4, remaining);
    const credits = 1 + randInt(rng, maxCredit);
    const width = Math.max(...def.shape.map((c) => c.col)) + 1;
    const height = Math.max(...def.shape.map((c) => c.row)) + 1;
    const day = randInt(rng, 8 - width);
    const row = randInt(rng, 15 - height);
    const candidate: Placement = {
      id: `forced_${week.seed}_${placements.length}`,
      key: def.key,
      category: def.category,
      name: pick(rng, def.names),
      day,
      row,
      creditsDelta: credits,
      energyDelta: def.energy,
      location: def.location,
      color: def.color,
      isConflict: false,
      holidayLabel: week.holidayName,
      forced: true,
    };
    const board = buildBoard([...placements, candidate]);
    const overlap = def.shape.some(
      (cell) => board[day + cell.col][row + cell.row].ids.length > 1
    );
    if (overlap) continue;
    placements.push(candidate);
    remaining -= credits;
  }

  if (remaining > 0 && placements.length > 0) {
    const last = placements[placements.length - 1];
    last.creditsDelta += remaining;
  }
  return placements;
}
