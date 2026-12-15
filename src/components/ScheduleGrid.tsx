import type { ReactNode } from "react";
import { DAYS, PIECE_MAP, ROWS, SLOT_LABELS } from "../data/catalog";
import type { ActivePiece, Placement, WeekInfo } from "../types";

interface ScheduleGridProps {
  week: WeekInfo;
  placements: Placement[];
  active?: ActivePiece | null;
  onCellClick?: (day: number, row: number) => void;
  onPlacementClick?: (placement: Placement) => void;
  onActiveClick?: () => void;
  selectedId?: string | null;
  compact?: boolean;
  dim?: boolean;
}

const TYPE_TAG: Record<string, string> = {
  workday: "工作日",
  workWeek: "工作周",
  weekend: "周末",
  holiday: "节假日",
  makeupWorkday: "调休",
  special: "校园日",
};

export function ScheduleGrid({
  week,
  placements,
  active,
  onCellClick,
  onPlacementClick,
  onActiveClick,
  selectedId,
  compact,
  dim,
}: ScheduleGridProps) {
  const cells: ReactNode[] = [];
  const tiles: ReactNode[] = [];

  for (let day = 0; day < DAYS; day += 1) {
    const info = week.days[day];
    for (let row = 0; row < ROWS; row += 1) {
      cells.push(
        <div
          key={`cell-${day}-${row}`}
          className={[
            "grid-cell",
            info.isHoliday ? "grid-cell-holiday" : "",
            info.isWeekend ? "grid-cell-weekend" : "",
            row === 0 ? "grid-cell-first" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ gridColumn: day + 2, gridRow: row + 2 }}
          onClick={() => onCellClick?.(day, row)}
        />
      );
    }
  }

  placements.forEach((placement) => {
    const def = PIECE_MAP[placement.key];
    const shape = placement.isFree ? [{ row: 0, col: 0 }] : def?.shape ?? [{ row: 0, col: 0 }];
    const visible = shape
      .map((cell) => ({ day: placement.day + cell.col, row: placement.row + cell.row, cell }))
      .filter((item) => item.row >= 0 && item.row < ROWS && item.day >= 0 && item.day < DAYS);
    const anchorIndex = visible[0]
      ? shape.findIndex((c) => c.col === visible[0].cell.col && c.row === visible[0].cell.row)
      : 0;

    shape.forEach((cell, index) => {
      const day = placement.day + cell.col;
      const row = placement.row + cell.row;
      if (row < 0 || row >= ROWS || day < 0 || day >= DAYS) return;
      const isAnchor = index === anchorIndex;
      const vertical = shape.length > 1 && !placement.isFree && def?.vertical;
      tiles.push(
        <div
          key={`tile-${placement.id}-${index}`}
          className={[
            "tile",
            placement.isConflict ? "tile-conflict" : "",
            placement.isFree ? "tile-free" : "",
            isAnchor ? "tile-anchor" : "",
            selectedId === placement.id ? "tile-selected" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{
            gridColumn: day + 2,
            gridRow: row + 2,
            background: placement.color,
            zIndex: 3,
          }}
          onClick={() => onPlacementClick?.(placement)}
          title={`${placement.name} · 学分 ${placement.creditsDelta >= 0 ? "+" : ""}${placement.creditsDelta} · 体力 ${placement.energyDelta >= 0 ? "+" : ""}${placement.energyDelta}`}
        >
          {isAnchor ? (
            <span className={`tile-label ${vertical ? "tile-label-vertical" : ""}`}>
              {placement.name}
            </span>
          ) : null}
          {isAnchor && placement.isConflict ? <span className="tile-warn">冲突</span> : null}
          {isAnchor && placement.holidayLabel && !compact ? (
            <span className="tile-holiday">{placement.holidayLabel}</span>
          ) : null}
        </div>
      );
    });
  });

  if (active) {
    active.def.shape.forEach((cell, index) => {
      const day = active.day + cell.col;
      const row = active.row + cell.row;
      if (row < 0 || row >= ROWS || day < 0 || day >= DAYS) return;
      tiles.push(
        <div
          key={`active-${index}`}
          className="tile tile-active"
          style={{
            gridColumn: day + 2,
            gridRow: row + 2,
            background: active.def.color,
            zIndex: 6,
          }}
          onClick={onActiveClick}
          title={onActiveClick ? "点击查看这门课的数值卡片" : undefined}
        >
          {index === 0 ? (
            <span className={`tile-label ${active.def.vertical ? "tile-label-vertical" : ""}`}>
              {active.name}
            </span>
          ) : null}
          {index === 0 ? (
            <span className="tile-delta">
              学{active.def.credits >= 0 ? "+" : ""}
              {active.def.credits} 体{active.def.energy >= 0 ? "+" : ""}
              {active.def.energy}
            </span>
          ) : null}
        </div>
      );
    });
  }

  return (
    <div className={`grid-scroll ${compact ? "grid-compact" : ""} ${dim ? "grid-dim" : ""}`}>
      <div className="grid">
        <div className="grid-corner" style={{ gridColumn: 1, gridRow: 1 }}>
          <span>时间</span>
        </div>
        {week.days.map((day, index) => (
          <div
            key={day.label}
            className={[
              "grid-day",
              day.isHoliday ? "grid-day-holiday" : "",
              day.isWeekend ? "grid-day-weekend" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={{ gridColumn: index + 2, gridRow: 1 }}
          >
            <strong>{day.label}</strong>
            <span className="grid-date">{day.dateLabel}</span>
            {!compact ? (
              <span
                className={`grid-tag ${day.isHoliday ? "grid-tag-holiday" : ""} ${
                  day.isWeekend ? "grid-tag-weekend" : ""
                }`}
              >
                {day.eventLabel ?? TYPE_TAG[day.type]}
              </span>
            ) : null}
          </div>
        ))}
        {SLOT_LABELS.map((label, index) => (
          <div key={label} className="grid-time" style={{ gridColumn: 1, gridRow: index + 2 }}>
            {label}
          </div>
        ))}
        {cells}
        {tiles}
      </div>
    </div>
  );
}

export function MiniSchedule({ placements }: { placements: Placement[] }) {
  const cells = Array.from({ length: DAYS * ROWS }, (_, i) => {
    const day = Math.floor(i / ROWS);
    const row = i % ROWS;
    const hit = placements.find((p) => {
      const def = PIECE_MAP[p.key];
      const shape = p.isFree ? [{ row: 0, col: 0 }] : def?.shape ?? [];
      return shape.some((c) => p.day + c.col === day && p.row + c.row === row);
    });
    return (
      <span
        key={i}
        className={`mini-cell ${hit ? "mini-cell-on" : ""}`}
        style={hit ? { background: hit.isConflict ? "#e2564d" : hit.color } : undefined}
        title={hit?.name}
      />
    );
  });
  return (
    <div className="mini-grid" aria-hidden="true">
      {cells}
    </div>
  );
}
