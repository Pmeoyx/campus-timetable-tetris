import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "../components/Modal";
import { ScheduleGrid } from "../components/ScheduleGrid";
import { DAY_NAMES, FREE_MAP, LOCATION_NAMES, PIECE_MAP, ROWS, SLOT_LABELS, TOTAL_PIECES } from "../data/catalog";
import { computeCreditTarget } from "../data/calendar";
import { currentProfileName } from "../game/profile";
import { usePlanner } from "../hooks/usePlanner";
import { drawEnergy } from "../game/trial";
import { createRng, makeId } from "../game/rng";
import { KEYS, loadJSON, saveJSON } from "../game/share";
import { blip } from "../game/sound";
import type { CellOffset, Placement, PlannerSnapshot, WeekInfo, WeeklySchedule } from "../types";

interface PlanScreenProps {
  week: WeekInfo;
  initialSnapshot?: PlannerSnapshot | null;
  onSnapshot: (snapshot: PlannerSnapshot) => void;
  onLocked: (schedule: WeeklySchedule) => void;
  onQuit: () => void;
}

function formatDelta(value: number): string {
  return `${value >= 0 ? "+" : ""}${value}`;
}

function slotRange(slots: number[]): string {
  if (slots.length === 0) return "";
  const first = slots[0];
  const last = slots[slots.length - 1];
  return `${SLOT_LABELS[first]} — ${SLOT_LABELS[Math.min(last + 1, ROWS - 1)]}`;
}

interface PieceDetail {
  name: string;
  typeLabel: string;
  category: string;
  credits: number;
  energy: number;
  location: string;
  shape: CellOffset[];
  color: string;
  holidayLabel?: string;
  isConflict?: boolean;
  forced?: boolean;
  where: string;
}

interface CrashState {
  phase: "flash" | "intro" | "clicks" | "hopelessChoice" | "collapsed";
  need: number;
  resumedNeed?: number;
  clicks: number;
  clickTimes: number[];
  hopeless: boolean;
}

const CATEGORY_DESC: Record<string, string> = {
  lecture: "普通课堂。学分稳定，体力也稳定地掉。",
  lab: "连续实验，学分最高，代价是当天基本废掉。",
  review: "复习课，学分少一点，体力消耗也小。",
  partTime: "兼职不给学分，但能换来一点校园生活剧情。",
  club: "社团活动，学分不多，主要产出剧情。",
  meal: "快速吃饭，恢复体力。",
  nap: "午睡，恢复体力。",
  earlyClass: "早八，同样的学分，多花一份体力。",
  longClass: "连堂，三节连上，学分高但消耗惊人。",
  free: "自由课程，只用来回血和回信誉。",
};

export function PlanScreen({ week, initialSnapshot, onSnapshot, onLocked, onQuit }: PlanScreenProps) {
  const [started, setStarted] = useState(false);
  const [detail, setDetail] = useState<PieceDetail | null>(null);
  const [adjustMode, setAdjustMode] = useState(false);
  const [adjustId, setAdjustId] = useState<string | null>(null);
  const [adjustUsed, setAdjustUsed] = useState(false);
  const [crash, setCrash] = useState<CrashState | null>(null);
  const planner = usePlanner(week, initialSnapshot, started && !detail && !crash);
  const { state, occupancy } = planner;
  // 学分要求随已放好的课程实时变化：所选课程学分总和 × 70%
  const creditTarget = useMemo(() => computeCreditTarget(state.placements), [state.placements]);
  const [soundOn, setSoundOn] = useState(true);
  const [endOpen, setEndOpen] = useState(false);
  const [fastLatch, setFastLatch] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const rolledActiveRef = useRef<unknown>(null);
  const lockedRef = useRef(false);
  const crashFinishRef = useRef<() => void>(() => {});
  // 彩蛋：每 3~6 局才有一局会碰到选课系统崩溃；命中局里每块方块仍按 10% 概率触发，每局最多一次
  const crashPlanRef = useRef<{ target: boolean } | null>(null);
  if (!crashPlanRef.current) {
    const saved = loadJSON<{
      gameCount: number;
      nextCrashGame: number;
      lastSeed?: string;
      targetSeed?: string;
    }>(KEYS.crash) ?? {
      gameCount: 0,
      nextCrashGame: 3 + Math.floor(Math.random() * 4),
    };
    if (saved.lastSeed === week.seed) {
      crashPlanRef.current = { target: saved.targetSeed === week.seed };
    } else {
      const next = {
        ...saved,
        gameCount: saved.gameCount + 1,
        lastSeed: week.seed,
      };
      const target = next.gameCount >= next.nextCrashGame;
      if (target) {
        next.targetSeed = week.seed;
        next.nextCrashGame = next.gameCount + 3 + Math.floor(Math.random() * 4);
      }
      saveJSON(KEYS.crash, next);
      crashPlanRef.current = { target };
    }
  }
  const spawnCountRef = useRef(0);
  const crashDoneRef = useRef(false);

  const snapshotRef = useRef(planner.snapshot);
  snapshotRef.current = planner.snapshot;

  useEffect(() => {
    onSnapshot(snapshotRef.current());
  }, [state.placements.length, state.placedCount, state.phase, onSnapshot]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (crash) return;
      if (detail) {
        if (event.key === "Escape") {
          event.preventDefault();
          setDetail(null);
        }
        return;
      }
      if (adjustMode) {
        const moves: Record<string, [number, number]> = {
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
        };
        const dir = moves[event.key];
        if (dir) {
          event.preventDefault();
          if (adjustId) planner.movePlacement(adjustId, dir[0], dir[1]);
        }
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        planner.move(-1);
        blip(soundOn, 320, 0.03);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        planner.move(1);
        blip(soundOn, 320, 0.03);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        planner.setSoftDrop(true);
      } else if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (state.phase === "falling") {
          planner.lockNow();
          blip(soundOn, 520, 0.08);
        }
      } else if (event.key === "p" || event.key === "P") {
        planner.togglePause();
      }
    };
    const upHandler = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") planner.setSoftDrop(fastLatch);
    };
    window.addEventListener("keydown", handler);
    window.addEventListener("keyup", upHandler);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("keyup", upHandler);
    };
  }, [planner, state.phase, soundOn, fastLatch, detail, adjustMode, adjustId, crash]);

  const conflict = state.conflict;
  const activeDef = state.active?.def;
  const atBottom = state.active
    ? state.active.row + Math.max(...state.active.def.shape.map((cell) => cell.row)) + 1 >= ROWS
    : false;

  const openActiveDetail = () => {
    if (!state.active) return;
    const info = week.days[state.active.day];
    setDetail({
      name: state.active.name,
      typeLabel: state.active.def.label,
      category: state.active.def.category,
      credits: state.active.def.credits,
      energy: state.active.def.energy,
      location: LOCATION_NAMES[state.active.def.location],
      shape: state.active.def.shape,
      color: state.active.def.color,
      holidayLabel: info?.eventLabel ?? (info?.isHoliday ? "假日课程" : undefined),
      where: `${DAY_NAMES[state.active.day]} · ${SLOT_LABELS[Math.max(0, state.active.row)] ?? ""}`,
    });
  };

  const openPlacementDetail = (placement: Placement) => {
    const def = PIECE_MAP[placement.key];
    setDetail({
      name: placement.name,
      typeLabel: def?.label ?? (placement.isFree ? "自由课程" : "课程"),
      category: placement.category,
      credits: placement.creditsDelta,
      energy: placement.energyDelta,
      location: LOCATION_NAMES[placement.location],
      shape: placement.isFree ? [{ row: 0, col: 0 }] : def?.shape ?? [],
      color: placement.color,
      holidayLabel: placement.holidayLabel,
      isConflict: placement.isConflict,
      forced: placement.forced,
      where: `${DAY_NAMES[placement.day]} · ${SLOT_LABELS[placement.row] ?? ""}`,
    });
  };

  const moveSelected = (dDay: number, dRow: number) => {
    if (!adjustId) return;
    planner.movePlacement(adjustId, dDay, dRow);
    blip(soundOn, 480, 0.04);
  };

  const finishAdjust = () => {
    setAdjustMode(false);
    setAdjustId(null);
    setAdjustUsed(true);
  };

  const freeSelected = state.selectedFree
    ? state.freeTray.find((item) => item.uid === state.selectedFree)
    : null;

  const adjustTarget = adjustId
    ? state.placements.find((p) => p.id === adjustId) ?? null
    : null;

  const dayTypeLine = useMemo(
    () =>
      week.days.map((day, index) => ({
        label: DAY_NAMES[index],
        text: day.eventLabel ?? day.typeLabel,
        holiday: day.isHoliday,
        weekend: day.isWeekend,
      })),
    [week.days]
  );

  const handleCellClick = (day: number, row: number) => {
    if (adjustMode) return;
    if (state.phase === "free") {
      planner.placeFree(day, row);
      blip(soundOn, 600, 0.05);
    }
  };

  const handleLockSchedule = () => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    const simSeed = makeId("sim");
    const { energy, tier } = drawEnergy(createRng(simSeed));
    const schedule: WeeklySchedule = {
      id: makeId("sched"),
      title: "我的一周课表",
      creatorName: currentProfileName(),
      creatorNote: "",
      calendarSeed: week.seed,
      simulationSeed: simSeed,
      week: { ...week, requiredCredits: creditTarget },
      placements: state.placements.filter((p) => !p.isFree),
      freePlacements: state.placements.filter((p) => p.isFree),
      hiddenEnergy: energy,
      energyTier: tier,
      reputationAtLock: state.stats.reputation,
      creditsAtLock: state.stats.credits,
      createdAt: new Date().toISOString(),
    };
    onLocked(schedule);
  };

  const finishCrash = () => {
    if (!crash) return;
    setCrash(null);
    handleLockSchedule();
  };
  crashFinishRef.current = finishCrash;

  // 新方块开始下落时：命中彩蛋的那一局里，每块方块按 10% 概率触发选课系统崩溃（每局最多一次）
  useEffect(() => {
    if (!started || !state.active || state.phase !== "falling" || crash) return;
    // 只在方块刚生成（还在课表上空）时判定一次，下落过程中 row 变化不重复触发
    if (state.active.row !== -1) return;
    if (rolledActiveRef.current === state.active) return;
    rolledActiveRef.current = state.active;
    spawnCountRef.current += 1;
    const plan = crashPlanRef.current;
    if (!plan || !plan.target || crashDoneRef.current) return;
    if (Math.random() >= 0.1) return;
    crashDoneRef.current = true;
    const hopeless = Math.random() < 0.3;
    const need = hopeless ? 0 : 2 + Math.floor(Math.random() * 4);
    setCrash({ phase: "flash", need, clicks: 0, clickTimes: [], hopeless });
  }, [started, state.active, state.phase, crash]);

  // 闪黑后缓缓出现弹窗
  useEffect(() => {
    if (crash?.phase !== "flash") return;
    const timer = window.setTimeout(() => {
      setCrash((prev) => (prev && prev.phase === "flash" ? { ...prev, phase: "intro" } : prev));
    }, 520);
    return () => window.clearTimeout(timer);
  }, [crash?.phase]);

  // 彻底崩溃：直接结束本周排课
  useEffect(() => {
    if (crash?.phase !== "collapsed") return;
    const timer = window.setTimeout(() => crashFinishRef.current(), 1800);
    return () => window.clearTimeout(timer);
  }, [crash?.phase]);

  const handleCrashClick = () => {
    if (!crash || crash.phase !== "clicks") return;
    const now = performance.now();
    const clickTimes = [...crash.clickTimes.filter((t) => now - t < 1000), now];
    if (clickTimes.length >= 6) {
      setCrash({ ...crash, phase: "collapsed", clickTimes });
      return;
    }
    const clicks = crash.clicks + 1;
    if (crash.hopeless && !crash.resumedNeed) {
      if (clicks >= 3) {
        setCrash({ ...crash, clicks, clickTimes, phase: "hopelessChoice" });
      } else {
        setCrash({ ...crash, clicks, clickTimes });
      }
      return;
    }
    const target = crash.resumedNeed ?? crash.need;
    if (clicks >= target) {
      setCrash(null);
      return;
    }
    setCrash({ ...crash, clicks, clickTimes });
  };

  return (
    <div className="screen plan-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="pill-btn" onClick={onQuit} aria-label="返回首页">
            ← 返回
          </button>
          <div>
            <p className="topbar-title">第 {Math.min(state.placedCount + 1, TOTAL_PIECES)} / {TOTAL_PIECES} 块课程</p>
            <p className="topbar-sub">
              {week.weekEvent} · 学分要求 {creditTarget} · 隐藏体力 ? ? ?
            </p>
          </div>
        </div>
        <div className="topbar-right">
          <button
            type="button"
            className={`pill-btn ${soundOn ? "pill-on" : ""}`}
            onClick={() => setSoundOn((v) => !v)}
          >
            音效 {soundOn ? "开" : "关"}
          </button>
          <button type="button" className="pill-btn" onClick={planner.togglePause}>
            {state.paused ? "继续" : "暂停"}
          </button>
        </div>
      </header>

      <div className="plan-layout">
        <aside className="side-panel">
          <div className="panel">
            <p className="panel-label">正在下落</p>
            {state.active ? (
              <div
                className="piece-card-clickable"
                role="button"
                tabIndex={0}
                onClick={openActiveDetail}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") openActiveDetail();
                }}
                title="查看这门课的数值卡片"
              >
                <div className="piece-preview">
                  {Array.from({ length: 3 }).map((_, r) => (
                    <div key={r} className="piece-preview-row">
                      {Array.from({ length: 3 }).map((__, c) => {
                        const filled = activeDef?.shape.some((cell) => cell.row === r && cell.col === c);
                        return (
                          <span
                            key={c}
                            className={`piece-dot ${filled ? "piece-dot-on" : ""}`}
                            style={filled ? { background: activeDef?.color } : undefined}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
                <h3 className="piece-name">{state.active.name}</h3>
                <p className="piece-type">{activeDef?.label}</p>
                <div className="chip-row">
                  <span className="chip chip-credit">学分 {formatDelta(activeDef?.credits ?? 0)}</span>
                  <span className="chip chip-energy">体力 {formatDelta(activeDef?.energy ?? 0)}</span>
                </div>
                {atBottom ? <p className="hint-line">已落到底部，点「锁定课程」放下。</p> : null}
                <p className="piece-tap">点方块看数值卡片</p>
              </div>
            ) : (
              <p className="muted">等待下一块课程…</p>
            )}
          </div>

          <div className="panel">
            <p className="panel-label">本周状态</p>
            <div className="stat-line">
              <span>信誉分</span>
              <strong className={state.stats.reputation < 60 ? "danger-text" : ""}>
                {state.stats.reputation}
              </strong>
            </div>
            <div className="stat-line">
              <span>学分</span>
              <strong>{state.stats.credits}</strong>
            </div>
            <div className="stat-line">
              <span>学分要求(70%)</span>
              <strong className={creditTarget > 24 ? "warn-text" : ""}>
                {creditTarget}
              </strong>
            </div>
            <div className="stat-line">
              <span>校园卡</span>
              <strong>¥{state.stats.money}</strong>
            </div>
            <div className="stat-line">
              <span>初始体力</span>
              <strong className="muted">??</strong>
            </div>
          </div>

          <div className="panel">
            <p className="panel-label">本周日历</p>
            <ul className="day-list">
              {dayTypeLine.map((day, i) => (
                <li key={i} className={day.holiday ? "day-holiday" : day.weekend ? "day-weekend" : ""}>
                  <span>{DAY_NAMES[i]}</span>
                  <span>{day.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <main className="board-column">
          <div className={`board-row ${state.phase === "free" ? "has-free" : ""}`}>
          <div
            className="board-shell"
            onTouchStart={(e) => {
              if (crash) return;
              const t = e.touches[0];
              touchStart.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              if (crash || !touchStart.current) return;
              const t = e.changedTouches[0];
              const dx = t.clientX - touchStart.current.x;
              const dy = t.clientY - touchStart.current.y;
              touchStart.current = null;
              if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
                planner.move(dx > 0 ? 1 : -1);
                blip(soundOn, 320, 0.03);
              } else if (dy > 40) {
                planner.lockNow();
                blip(soundOn, 520, 0.08);
              }
            }}
          >
            <ScheduleGrid
              week={week}
              placements={state.placements}
              active={state.active}
              onCellClick={handleCellClick}
              onActiveClick={openActiveDetail}
              selectedId={adjustMode ? adjustId : null}
              onPlacementClick={(placement) => {
                if (adjustMode) {
                  setAdjustId(placement.forced ? null : placement.id);
                  return;
                }
                if (state.phase === "free" && placement.isFree) {
                  planner.removeFree(placement.id);
                  return;
                }
                openPlacementDetail(placement);
              }}
            />
          </div>

          {state.phase === "free" ? (
            <aside className="free-column">
              <div className="panel">
                <p className="panel-label">自由课程</p>
                <p className="muted small">点选课程，再点课表空格放置。</p>
                <div className="free-tray">
                  {state.freeTray.map((item) => {
                    const def = FREE_MAP[item.key];
                    if (!def) return null;
                    return (
                      <button
                        type="button"
                        key={item.uid}
                        className={`free-chip ${state.selectedFree === item.uid ? "free-chip-on" : ""}`}
                        style={{ borderColor: def.color }}
                        onClick={() => planner.selectFree(state.selectedFree === item.uid ? null : item.uid)}
                      >
                        <strong style={{ color: def.color }}>{def.name}</strong>
                        <span>
                          体力 {formatDelta(def.energy)}
                          {def.credits ? ` · 学分 +${def.credits}` : ""}
                          {def.reputation ? ` · 信誉 +${def.reputation}` : ""}
                        </span>
                      </button>
                    );
                  })}
                  {state.freeTray.length === 0 ? <p className="muted small">自由课程都放好了。</p> : null}
                </div>
                {freeSelected ? (
                  <p className="hint-line">
                    已选中「{FREE_MAP[freeSelected.key]?.name}」，点击课表里的空格放置。
                  </p>
                ) : null}
              </div>

              <div className="panel">
                <p className="panel-label">微调课表</p>
                {!adjustMode ? (
                  <>
                    <p className="muted small">
                      排完之后可以自由挪动任意多块课程，但整张课表只能保存一次修改。
                    </p>
                    <button
                      type="button"
                      className="btn btn-ghost btn-block"
                      disabled={adjustUsed || state.placements.length === 0}
                      onClick={() => {
                        setAdjustMode(true);
                        setAdjustId(null);
                        blip(soundOn, 600, 0.05);
                      }}
                    >
                      {adjustUsed ? "已保存，不能再改" : "开始调整"}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="muted small">
                      {adjustTarget
                        ? `已选中「${adjustTarget.name}」，用方向键或下面的按钮移动`
                        : "点一下课表里的课程方块选中它，可以反复移动任意多块"}
                    </p>
                    <div className="adjust-pad">
                      <button type="button" onClick={() => moveSelected(0, -1)} disabled={!adjustId} aria-label="上移">
                        ↑
                      </button>
                      <button type="button" onClick={() => moveSelected(-1, 0)} disabled={!adjustId} aria-label="左移">
                        ←
                      </button>
                      <button type="button" onClick={() => moveSelected(1, 0)} disabled={!adjustId} aria-label="右移">
                        →
                      </button>
                      <button type="button" onClick={() => moveSelected(0, 1)} disabled={!adjustId} aria-label="下移">
                        ↓
                      </button>
                    </div>
                    <p className="muted small">可以压到别的课程上（会变成冲突），保存后课表就定稿了。</p>
                    <button type="button" className="btn btn-primary btn-block" onClick={finishAdjust}>
                      保存课表修改
                    </button>
                  </>
                )}
              </div>
            </aside>
          ) : null}
          </div>

          <div className="progress-row">
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${Math.min(100, (state.placedCount / TOTAL_PIECES) * 100)}%` }}
              />
            </div>
            <span>{Math.round(occupancy * 100)}% 已占用</span>
          </div>

          <div className="control-row">
            <button
              type="button"
              className="ctl-btn"
              onClick={() => planner.move(-1)}
              disabled={state.phase !== "falling" || Boolean(crash)}
            >
              ← 左移
            </button>
            <button
              type="button"
              className="ctl-btn ctl-main"
              onClick={() => {
                planner.lockNow();
                blip(soundOn, 520, 0.08);
              }}
              disabled={state.phase !== "falling" || Boolean(crash)}
            >
              锁定课程
            </button>
            <button
              type="button"
              className="ctl-btn"
              onClick={() => planner.move(1)}
              disabled={state.phase !== "falling" || Boolean(crash)}
            >
              右移 →
            </button>
            <button
              type="button"
              className={`ctl-btn ctl-down ${fastLatch ? "ctl-down-on" : ""}`}
              onClick={() => {
                const next = !fastLatch;
                setFastLatch(next);
                planner.setSoftDrop(next);
                blip(soundOn, next ? 760 : 420, 0.05);
              }}
              disabled={state.phase !== "falling" || Boolean(crash)}
              aria-pressed={fastLatch}
            >
              {fastLatch ? "加速中 ↓" : "加速 ↓"}
            </button>
          </div>

          {state.phase === "falling" && state.placedCount > 0 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setEndOpen(true)}>
              结束排课（已排 {state.placedCount} 块）
            </button>
          ) : null}
        </main>

        <aside className="side-panel">
          <div className="panel">
            <p className="panel-label">课表信息</p>
            {week.forcedCredits ? (
              <div className="forced-banner">
                <strong>教务处强制排课</strong>
                <p>
                  上周缺 {week.forcedCredits} 学分，教务处已在本周课表预排
                  {state.placements.filter((p) => p.forced).length} 门共 {week.forcedCredits}
                  学分的固定课程，不能移除。
                </p>
              </div>
            ) : null}
            <button type="button" className="btn btn-primary btn-block" onClick={handleLockSchedule}>
              锁定课表并揭晓体力
            </button>
            <p className="muted small">
              锁定后本节课表就固定了，好友试玩会使用同一份体力和随机种子。课表名称、昵称和给好友的留言会在试课结束、打开礼物卡后再编辑。
            </p>
          </div>

          <div className="panel panel-tip">
            <p className="panel-label">操作</p>
            <p className="muted small">
              电脑：← → 移动，↓ 加速，空格锁定，P 暂停。
              <br />
              手机：左右滑动换日期，向下滑动锁定。
              <br />
              加速按钮点一下开始加速，再点一下恢复。
            </p>
          </div>
        </aside>
      </div>

      {detail ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="课程数值卡片">
          <div className="piece-detail">
            <button
              type="button"
              className="detail-close"
              onClick={() => setDetail(null)}
              aria-label="返回排课"
              title="返回排课"
            >
              ×
            </button>
            <p className="detail-kicker">课程卡片</p>
            <h3 className="detail-name">{detail.name}</h3>
            <div className="detail-chips">
              <span>{detail.typeLabel}</span>
              <span>{detail.location}</span>
              {detail.holidayLabel ? <span className="detail-holiday">{detail.holidayLabel}</span> : null}
              {detail.isConflict ? <span className="detail-conflict">冲突</span> : null}
              {detail.forced ? <span className="detail-conflict">教务处强制排课</span> : null}
            </div>
            <div
              className="detail-shape"
              style={{
                gridTemplateColumns: `repeat(${Math.max(...detail.shape.map((c) => c.col)) + 1}, 26px)`,
              }}
            >
              {Array.from({ length: Math.max(...detail.shape.map((c) => c.row), 0) + 1 }).map((_, r) =>
                Array.from({ length: Math.max(...detail.shape.map((c) => c.col)) + 1 }).map((__, c) => {
                  const on = detail.shape.some((cell) => cell.row === r && cell.col === c);
                  return (
                    <span
                      key={`${r}-${c}`}
                      className={`detail-cell ${on ? "detail-cell-on" : ""}`}
                      style={on ? { background: detail.color } : undefined}
                    />
                  );
                })
              )}
            </div>
            <div className="detail-stats">
              <div>
                <span>学分变化</span>
                <strong className={detail.credits >= 0 ? "good-text" : "danger-text"}>
                  {formatDelta(detail.credits)}
                </strong>
              </div>
              <div>
                <span>体力变化</span>
                <strong className={detail.energy >= 0 ? "good-text" : "danger-text"}>
                  {formatDelta(detail.energy)}
                </strong>
              </div>
            </div>
            <p className="detail-desc">{CATEGORY_DESC[detail.category] ?? ""}</p>
            <p className="detail-where">位置：{detail.where}</p>
          </div>
        </div>
      ) : null}

      <Modal
        open={!started}
        title="开始排课"
        tone="notice"
        footer={
          <button type="button" className="btn btn-primary btn-lg" onClick={() => setStarted(true)}>
            开始排课
          </button>
        }
      >
        <ul className="help-list">
          <li className="rule-tone">成功率很低，进医院是正常操作。</li>
          <li>目标：把最多 30 块课程方块排进下面这张周课表，随时可以「结束排课」提前收工。</li>
          <li>方块会一直往下落，只有你点「锁定课程」才会停下并放进课表。</li>
          <li>← → 换日期，↓ 加速；手机可以左右滑动换日期、向下滑动锁定。</li>
          <li>加速按钮点一下开启，再点一下关闭。</li>
          <li>课表重叠会弹出冲突确认，硬排要扣 5 信誉，试课时还可能触发特殊事件。</li>
          <li>试课时每节课上课前都能选择「请假」，请假回复 15 体力，但拿不到本课学分，还会扣 3 点信誉。</li>
          <li>本周学分要求取你所选课程学分总和的 70%，请假过多、迟到、睡着导致没达标，会收到教务处警告（叫家长、强制排课、通报批评、延毕预警）。</li>
          <li>排课途中偶尔会遇到一点和真实大学生活很像的小插曲，遇到时别慌，凭直觉处理就好。</li>
          <li>排课阶段看不到本周初始体力，锁定课表后才会揭晓。</li>
        </ul>
      </Modal>

      <Modal
        open={Boolean(conflict)}
        title="检测到课程冲突"
        tone="warning"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => planner.resolveConflict(false)}>
              我不行（回收课程）
            </button>
            <button type="button" className="btn btn-danger" onClick={() => planner.resolveConflict(true)}>
              我可以（硬排）
            </button>
          </>
        }
      >
        {conflict ? (
          <div className="conflict-body">
            <p className="conflict-when">
              {DAY_NAMES[conflict.day]} · {slotRange(conflict.slots)}
            </p>
            <div className="conflict-pair">
              <div>
                <span className="muted small">新课程</span>
                <strong>{conflict.newName}</strong>
              </div>
              <div>
                <span className="muted small">原有课程</span>
                <strong>{conflict.existingNames.join(" / ")}</strong>
              </div>
            </div>
            <p className="conflict-risk">
              冲突将产生信誉风险：-{conflict.groupCount * 5}（{conflict.groupCount} 个冲突时段组 × 5 分）
            </p>
            <p className="muted small">
              硬排后课程会重叠保留，试课时可能触发特殊事件。
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={state.paused}
        title="已暂停"
        footer={
          <button type="button" className="btn btn-primary" onClick={planner.togglePause}>
            继续排课
          </button>
        }
      >
        <ul className="help-list">
          <li>← → 左右切换日期，↓ 加速下落，空格或回车锁定。</li>
          <li>加速按钮是开关：点一下开始加速，再点一下恢复。</li>
          <li>课程方块上只显示学分和体力变化，看不到本周初始体力。</li>
          <li>手机可以左右滑动换日期，向下滑动锁定课程。</li>
          <li>课表未锁定时刷新页面，进度会保存在本地。</li>
        </ul>
      </Modal>

      <Modal
        open={endOpen}
        title="要提前结束排课吗？"
        tone="notice"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setEndOpen(false)}>
              再排一会
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setEndOpen(false);
                planner.endEarly();
              }}
            >
              去放自由课程
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEndOpen(false);
                handleLockSchedule();
              }}
            >
              直接锁定课表
            </button>
          </>
        }
      >
        <p>
          已排 {state.placedCount} 块课程，占用率 {Math.round(occupancy * 100)}%。
        </p>
        <p className="muted small">
          提前结束不扣信誉，剩下的课程不会进入课表，但学分也会少一些。可以先放几节恢复类自由课程再锁定。
        </p>
      </Modal>

      {crash ? (
        <div className="crash-overlay" role="dialog" aria-modal="true" aria-label="选课系统崩溃">
          {crash.phase !== "flash" ? (
            <div
              className={`modal modal-danger modal-crash ${
                crash.phase === "collapsed" ? "modal-crash-strong" : ""
              }`}
            >
              {crash.phase === "intro" ? (
                <>
                  <h3 className="modal-title">选课系统崩溃</h3>
                  <div className="modal-body">
                    <p className="event-title">当前排课人数过多，系统崩溃。</p>
                    <p className="muted small">要挣扎一下吗？也许还能抢救，也许怎么按都没用。</p>
                  </div>
                  <div className="modal-footer">
                    <button type="button" className="btn btn-ghost" onClick={finishCrash}>
                      算了，直接试课
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        setCrash({ ...crash, phase: "clicks", clicks: 0, clickTimes: [] })
                      }
                    >
                      挣扎一下
                    </button>
                  </div>
                </>
              ) : null}

              {crash.phase === "clicks" ? (
                <>
                  <h3 className="modal-title">当前排课人数过多，系统崩溃</h3>
                  <div className="modal-body">
                    <p>
                      {crash.hopeless && !crash.resumedNeed
                        ? "你疯狂点击重试，但系统一点反应都没有……"
                        : "点击下方按钮不断重试，也许就能把课表抢回来。"}
                    </p>
                    <p className="crash-counter">已尝试 {crash.clicks} 次</p>
                    <button type="button" className="crash-click-btn" onClick={handleCrashClick}>
                      再试一次
                    </button>
                    <p className="muted small crash-tip">注意：点得太快可能会让系统彻底崩溃。</p>
                  </div>
                </>
              ) : null}

              {crash.phase === "hopelessChoice" ? (
                <>
                  <h3 className="modal-title">系统毫无反应</h3>
                  <div className="modal-body">
                    <p>已经试了很多次，怎么按都不能继续排课。</p>
                    <p className="muted small">要放弃本周排课直接开始试课吗？</p>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={finishCrash}
                    >
                      放弃（直接开始试课）
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        setCrash({
                          ...crash,
                          phase: "clicks",
                          clicks: 0,
                          clickTimes: [],
                          resumedNeed: 2 + Math.floor(Math.random() * 5),
                        })
                      }
                    >
                      继续挣扎
                    </button>
                  </div>
                </>
              ) : null}

              {crash.phase === "collapsed" ? (
                <>
                  <h3 className="modal-title">系统彻底崩溃</h3>
                  <div className="modal-body">
                    <p>点击速度过快，选课系统彻底崩溃。</p>
                    <p className="muted small">本周排课到此结束，正在进入试课……</p>
                  </div>
                  <div className="modal-footer">
                    <button type="button" className="btn btn-danger" onClick={finishCrash}>
                      开始试课
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
