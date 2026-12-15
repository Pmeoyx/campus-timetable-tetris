import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { FREE_COURSES, FREE_MAP, HOLIDAY_LABELS, PIECES, TOTAL_PIECES, ROWS } from "../data/catalog";
import {
  buildBoard,
  findOverlap,
  occupancyRate,
  pieceHeight,
  pieceWidth,
  placementCells,
  shapeOf,
} from "../game/board";
import { makeId, pick, weightedPick } from "../game/rng";
import type {
  ActivePiece,
  ConflictPreview,
  FreeTrayItem,
  Placement,
  PlannerSnapshot,
  PlannerStats,
  WeekInfo,
} from "../types";

export type PlannerPhase = "falling" | "conflict" | "free" | "locked";

interface State {
  week: WeekInfo;
  placements: Placement[];
  active: ActivePiece | null;
  placedCount: number;
  phase: PlannerPhase;
  conflict: ConflictPreview | null;
  stats: PlannerStats;
  freeTray: FreeTrayItem[];
  selectedFree: string | null;
  paused: boolean;
  softDrop: boolean;
}

type Action =
  | { type: "tick" }
  | { type: "move"; dir: -1 | 1 }
  | { type: "softDrop"; value: boolean }
  | { type: "lockNow" }
  | { type: "resolve"; hard: boolean }
  | { type: "togglePause" }
  | { type: "selectFree"; uid: string | null }
  | { type: "placeFree"; day: number; row: number }
  | { type: "removeFree"; id: string }
  | { type: "movePlacement"; id: string; dDay: number; dRow: number }
  | { type: "endEarly" }
  | { type: "restore"; snapshot: PlannerSnapshot };

function spawnNext(state: State): State {
  const def = weightedPick(Math.random, PIECES);
  const active: ActivePiece = {
    def,
    name: pick(Math.random, def.names),
    day: 3,
    row: -1,
  };
  return { ...state, active, phase: "falling", conflict: null, paused: false };
}

function makeFreeTray(count = 5): FreeTrayItem[] {
  const rest = FREE_COURSES.filter((f) => f.energy > 0 && f.credits === 0);
  const work = FREE_COURSES.filter((f) => f.credits > 0 || f.energy < 0);
  const restCount = Math.max(2, count - 2);
  const keys: string[] = [];
  for (let i = 0; i < restCount && rest.length > 0; i += 1) keys.push(pick(Math.random, rest).key);
  for (let i = 0; i < count - restCount && work.length > 0; i += 1) keys.push(pick(Math.random, work).key);
  // 打乱顺序，避免同类总排在前面
  for (let i = keys.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  return keys.map((key) => ({ uid: makeId("f"), key }));
}

function holidayLabelFor(week: WeekInfo, day: number): string | undefined {
  const info = week.days[day];
  if (info?.eventLabel) return `假日·${info.eventLabel}`;
  if (info?.isHoliday) return pick(Math.random, HOLIDAY_LABELS);
  if (info?.isWeekend) return "周末实验";
  return undefined;
}

function lockPiece(state: State, hard: boolean): State {
  const current = state.active;
  if (!current) return state;
  const active: ActivePiece = { ...current, row: Math.max(0, current.row) };
  const board = buildBoard(state.placements);
  const overlap = findOverlap(board, active, state.placements);
  const isConflict = overlap.slots.length > 0;

  if (isConflict && !hard) {
    return {
      ...state,
      phase: "conflict",
      conflict: {
        day: active.day,
        slots: overlap.slots,
        existingNames: overlap.existingNames,
        newName: active.name,
        groupCount: overlap.groupCount,
      },
    };
  }

  const placement: Placement = {
    id: makeId("c"),
    key: active.def.key,
    category: active.def.category,
    name: active.name,
    day: active.day,
    row: active.row,
    creditsDelta: active.def.credits,
    energyDelta: active.def.energy,
    location: active.def.location,
    color: active.def.color,
    isConflict,
    conflictGroupId: isConflict ? makeId("cg") : undefined,
    holidayLabel: holidayLabelFor(state.week, active.day),
  };

  const nextPlacements = [...state.placements, placement];
  const penalty = isConflict ? overlap.groupCount * 5 : 0;
  const placedCount = state.placedCount + 1;

  const base: State = {
    ...state,
    placements: nextPlacements,
    placedCount,
    active: null,
    conflict: null,
    stats: {
      ...state.stats,
      reputation: Math.max(0, state.stats.reputation - penalty),
    },
  };

  if (placedCount >= TOTAL_PIECES) {
    return {
      ...base,
      phase: "free",
      freeTray: makeFreeTray(),
      selectedFree: null,
    };
  }
  return spawnNext(base);
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "tick": {
      if (!state.active || state.phase !== "falling" || state.paused) return state;
      const nextRow = state.active.row + 1;
      if (nextRow + pieceHeight(state.active) > ROWS) {
        // 落到底部后不再自动放下，等玩家自己按“锁定课程”
        return state;
      }
      return { ...state, active: { ...state.active, row: nextRow } };
    }
    case "move": {
      if (!state.active || state.phase !== "falling") return state;
      const width = pieceWidth(state.active);
      const day = state.active.day + action.dir;
      if (day < 0 || day + width > 7) return state;
      return { ...state, active: { ...state.active, day } };
    }
    case "softDrop":
      return { ...state, softDrop: action.value };
    case "lockNow": {
      if (!state.active || state.phase !== "falling") return state;
      return lockPiece(state, false);
    }
    case "resolve": {
      if (state.phase !== "conflict") return state;
      if (action.hard) return lockPiece(state, true);
      // 回收：不扣信誉，直接生成下一块
      return spawnNext({ ...state, active: null, conflict: null });
    }
    case "togglePause":
      return { ...state, paused: !state.paused };
    case "selectFree":
      return { ...state, selectedFree: action.uid };
    case "placeFree": {
      if (state.phase !== "free" || !state.selectedFree) return state;
      const item = state.freeTray.find((f) => f.uid === state.selectedFree);
      if (!item) return state;
      const def = FREE_MAP[item.key];
      if (!def) return state;
      const board = buildBoard(state.placements);
      if (action.day < 0 || action.day > 6 || action.row < 0 || action.row >= ROWS) return state;
      if (board[action.day][action.row].ids.length > 0) return state;
      const placement: Placement = {
        id: makeId("c"),
        key: def.key,
        category: "free",
        name: def.name,
        day: action.day,
        row: action.row,
        creditsDelta: def.credits,
        energyDelta: def.energy,
        location: def.location,
        color: def.color,
        isConflict: false,
        isFree: true,
      };
      return {
        ...state,
        placements: [...state.placements, placement],
        freeTray: state.freeTray.filter((f) => f.uid !== item.uid),
        selectedFree: null,
      };
    }
    case "removeFree": {
      const placement = state.placements.find((p) => p.id === action.id);
      if (!placement || !placement.isFree) return state;
      return {
        ...state,
        placements: state.placements.filter((p) => p.id !== action.id),
        freeTray: [...state.freeTray, { uid: makeId("f"), key: placement.key }],
      };
    }
    case "movePlacement": {
      if (state.phase !== "free") return state;
      const target = state.placements.find((p) => p.id === action.id);
      if (!target) return state;
      const shape = shapeOf(target);
      const width = Math.max(...shape.map((c) => c.col)) + 1;
      const height = Math.max(...shape.map((c) => c.row)) + 1;
      const nextDay = target.day + action.dDay;
      const nextRow = target.row + action.dRow;
      if (nextDay < 0 || nextDay + width > 7) return state;
      if (nextRow < 0 || nextRow + height > ROWS) return state;
      const moved = state.placements.map((p) =>
        p.id === target.id ? { ...p, day: nextDay, row: nextRow } : p
      );
      // 允许移动到别的课程上方，重叠会变成冲突
      const board = buildBoard(moved);
      return {
        ...state,
        placements: moved.map((p) => {
          const clash = placementCells(p).some((cell) => board[cell.day][cell.row].ids.length > 1);
          return clash === Boolean(p.isConflict) ? p : { ...p, isConflict: clash };
        }),
      };
    }
    case "endEarly":
      return {
        ...state,
        phase: "free",
        active: null,
        conflict: null,
        freeTray: makeFreeTray(),
        selectedFree: null,
      };
    case "restore": {
      const snap = action.snapshot;
      const restored: State = {
        ...state,
        placements: snap.placements,
        placedCount: snap.placedCount,
        phase: snap.phase,
        stats: {
          reputation: snap.reputation,
          credits: snap.credits,
          money: snap.money,
        },
        freeTray: snap.freeTray,
        selectedFree: null,
        paused: false,
        conflict: null,
        active: null,
        softDrop: false,
      };
      return snap.phase === "falling" ? spawnNext(restored) : restored;
    }
    default:
      return state;
  }
}

export function usePlanner(week: WeekInfo, initial?: PlannerSnapshot | null, enabled = true) {
  const initialRef = useRef(initial);
  const [state, dispatch] = useReducer(
    reducer,
    week,
    (wk): State => {
      const base: State = {
        week: wk,
        placements: [],
        active: null,
        placedCount: 0,
        phase: "falling",
        conflict: null,
        stats: { reputation: 100, credits: 0, money: 200 },
        freeTray: [],
        selectedFree: null,
        paused: false,
        softDrop: false,
      };
      const snap = initialRef.current;
      if (snap) return reducer({ ...base }, { type: "restore", snapshot: snap });
      return spawnNext(base);
    }
  );

  useEffect(() => {
    if (!enabled) return;
    if (!state.active || state.phase !== "falling" || state.paused) return;
    const delay = state.softDrop ? 150 : 900;
    const timer = window.setTimeout(() => dispatch({ type: "tick" }), delay);
    return () => window.clearTimeout(timer);
  }, [state, enabled]);

  const board = useMemo(() => buildBoard(state.placements), [state.placements]);
  const occupancy = useMemo(() => occupancyRate(board), [board]);

  const snapshot = useCallback(
    (): PlannerSnapshot => ({
      placements: state.placements,
      placedCount: state.placedCount,
      phase: state.phase,
      freeTray: state.freeTray,
      ...state.stats,
    }),
    [state]
  );

  return {
    state,
    board,
    occupancy,
    snapshot,
    move: (dir: -1 | 1) => dispatch({ type: "move", dir }),
    setSoftDrop: (value: boolean) => dispatch({ type: "softDrop", value }),
    lockNow: () => dispatch({ type: "lockNow" }),
    resolveConflict: (hard: boolean) => dispatch({ type: "resolve", hard }),
    togglePause: () => dispatch({ type: "togglePause" }),
    selectFree: (uid: string | null) => dispatch({ type: "selectFree", uid }),
    placeFree: (day: number, row: number) => dispatch({ type: "placeFree", day, row }),
    removeFree: (id: string) => dispatch({ type: "removeFree", id }),
    movePlacement: (id: string, dDay: number, dRow: number) =>
      dispatch({ type: "movePlacement", id, dDay, dRow }),
    endEarly: () => dispatch({ type: "endEarly" }),
  };
}

export type PlannerApi = ReturnType<typeof usePlanner>;
