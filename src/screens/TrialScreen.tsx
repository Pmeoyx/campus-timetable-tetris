import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "../components/Modal";
import { CampusMap } from "../components/CampusMap";
import { DAY_NAMES, LOCATION_NAMES, SLOT_LABELS } from "../data/catalog";
import { finalizeTrial, TrialSession, type TrialChoice } from "../game/trial";
import type { TrialResult, TrialStep, WeeklySchedule } from "../types";

interface TrialScreenProps {
  schedule: WeeklySchedule;
  onFinish: (result: TrialResult) => void;
  heading?: string;
  onBack?: () => void;
}

const EVENT_TONE: Record<string, string> = {
  late: "tone-warn",
  sleep: "tone-warn",
  hospital: "tone-danger",
  clone: "tone-danger",
  settle: "tone-notice",
  free: "tone-good",
  leave: "tone-warn",
};

export function TrialScreen({ schedule, onFinish, heading, onBack }: TrialScreenProps) {
  const placements = useMemo(
    () => [...schedule.placements, ...schedule.freePlacements],
    [schedule]
  );

  const [session] = useState(
    () =>
      new TrialSession(
        placements,
        schedule.week.days,
        schedule.hiddenEnergy,
        schedule.reputationAtLock,
        schedule.simulationSeed,
        schedule.week.requiredCredits
      )
  );

  const [step, setStep] = useState<TrialStep | null>(null);
  const [log, setLog] = useState<TrialStep[]>([]);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [acked, setAcked] = useState(false);
  const [flashDone, setFlashDone] = useState(true);
  const [finished, setFinished] = useState(false);
  const [stopped, setStopped] = useState(false);
  const startedRef = useRef(false);

  const advance = useCallback(
    (choice?: TrialChoice) => {
      const next = session.advance(choice ?? "attend");
      if (!next) {
        setFinished(true);
        return;
      }
      setStep(next);
      setLog((prev) => [...prev, next]);
      setAcked(false);
    },
    [session]
  );

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    advance();
  }, [advance]);

  // 迟到 / 进医院：先让画面闪红，再弹出警报
  useEffect(() => {
    if (!step) return;
    const needsFlashDelay =
      Boolean(step.requiresAck) && (step.kind === "late" || step.kind === "hospital");
    if (!needsFlashDelay) {
      setFlashDone(true);
      return;
    }
    setFlashDone(false);
    const timer = window.setTimeout(() => setFlashDone(true), 420);
    return () => window.clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    if (!step || finished || paused || stopped) return;
    if (step.requiresAck && !acked) return;
    const timer = window.setTimeout(() => advance(), Math.max(180, step.duration / speed));
    return () => window.clearTimeout(timer);
  }, [step, finished, paused, stopped, acked, speed, advance]);

  useEffect(() => {
    if (!finished || !session.result) return;
    const timer = window.setTimeout(() => onFinish(session.result as TrialResult), 900);
    return () => window.clearTimeout(timer);
  }, [finished, onFinish, session]);

  if (!step) return null;

  const stats = step.after;
  const energyPercent = Math.max(0, Math.min(100, (stats.energy / 140) * 100));
  const isCloneStep = step.kind === "clone";
  const isDecision = step.kind === "decide";
  const modalOpen = Boolean(step.requiresAck) && !acked && flashDone && !isDecision;
  const canQuit = step.kind === "hospital" || step.kind === "clone";
  const flashRed = step.kind === "late" || step.kind === "hospital";
  const progress = ((step.dayIndex * 14 + step.slotIndex + 1) / 98) * 100;

  const handleGiveUp = () => {
    setStopped(true);
    onFinish(
      finalizeTrial(
        step.after,
        placements,
        schedule.week.days,
        schedule.week.requiredCredits,
        schedule.simulationSeed
      )
    );
  };

  return (
    <div className="screen trial-screen">
      <header className="topbar">
        <div className="topbar-left">
          {onBack ? (
            <button type="button" className="pill-btn" onClick={onBack} aria-label="返回上一页">
              ← 返回
            </button>
          ) : null}
          <div>
            <p className="topbar-title">{heading ?? "校园试课进行中"}</p>
            <p className="topbar-sub">
              {DAY_NAMES[step.dayIndex]} {SLOT_LABELS[step.slotIndex] ?? ""} · {LOCATION_NAMES[step.to]}
            </p>
          </div>
        </div>
        <div className="topbar-right">
          <button
            type="button"
            className="pill-btn"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
          >
            {speed} 倍速
          </button>
          <button type="button" className="pill-btn" onClick={() => setPaused((p) => !p)}>
            {paused ? "继续" : "暂停"}
          </button>
        </div>
      </header>

      <div className="trial-layout">
        <aside className="side-panel">
          <div className="panel">
            <p className="panel-label">生存状态</p>
            <div className="energy-block">
              <div className="energy-head">
                <span>体力</span>
                <strong className={stats.energy < 20 ? "danger-text" : ""}>{stats.energy}</strong>
              </div>
              <div className="energy-track">
                <div
                  className={`energy-fill ${stats.energy < 20 ? "energy-fill-low" : ""}`}
                  style={{ width: `${energyPercent}%` }}
                />
              </div>
            </div>
            <div className="stat-line">
              <span>学分（要求 {schedule.week.requiredCredits}）</span>
              <strong className={stats.credits < schedule.week.requiredCredits ? "warn-text" : "good-text"}>
                {stats.credits}
              </strong>
            </div>
            <div className="stat-line">
              <span>信誉</span>
              <strong className={stats.reputation < 60 ? "danger-text" : stats.reputation < 75 ? "warn-text" : ""}>
                {stats.reputation}
              </strong>
            </div>
            <div className="stat-line">
              <span>校园卡</span>
              <strong className={stats.money < 0 ? "danger-text" : ""}>¥{stats.money}</strong>
            </div>
          </div>

          <div className="panel">
            <p className="panel-label">事件统计</p>
            <div className="mini-stats">
              <div>
                <span>迟到</span>
                <strong>{stats.lateCount}</strong>
              </div>
              <div>
                <span>睡着</span>
                <strong>{stats.sleepCount}</strong>
              </div>
              <div>
                <span>冲突</span>
                <strong>{stats.conflictCount}</strong>
              </div>
              <div>
                <span>进医院</span>
                <strong>{stats.hospitalCount}</strong>
              </div>
            </div>
          </div>
        </aside>

        <main className="trial-main">
          {flashRed ? <div key={step.id} className="damage-flash" aria-hidden="true" /> : null}
          <CampusMap
            location={step.to}
            sleeping={step.kind === "sleep"}
            cloneMode={isCloneStep}
            cloneNames={step.detail}
          />

          {isDecision ? (
            <div className="decision-card">
              <div>
                <p className="decision-kicker">上课前</p>
                <p className="event-title">{step.title}</p>
                <p className="event-text">{step.text}</p>
                <p className="decision-stats">
                  当前体力 {stats.energy} · 学分 {stats.credits} · 信誉 {stats.reputation}
                </p>
              </div>
              <div className="decision-actions">
                <button type="button" className="btn btn-ghost" onClick={() => advance("leave")}>
                  请假
                </button>
                <button type="button" className="btn btn-primary" onClick={() => advance("attend")}>
                  去上课
                </button>
              </div>
            </div>
          ) : (
            <div className={`event-card ${EVENT_TONE[step.kind] ?? ""}`}>
              <div>
                <p className="event-title">{step.title}</p>
                <p className="event-text">{step.text}</p>
              </div>
              <div className="event-delta">
                {step.delta.energy ? (
                  <span className={step.delta.energy > 0 ? "good-text" : "danger-text"}>
                    体力 {step.delta.energy > 0 ? "+" : ""}
                    {step.delta.energy}
                  </span>
                ) : null}
                {step.delta.credits ? (
                  <span className={step.delta.credits > 0 ? "good-text" : "danger-text"}>
                    学分 {step.delta.credits > 0 ? "+" : ""}
                    {step.delta.credits}
                  </span>
                ) : null}
                {step.delta.reputation ? (
                  <span className="danger-text">信誉 {step.delta.reputation}</span>
                ) : null}
                {step.delta.money ? <span className="danger-text">¥{step.delta.money}</span> : null}
              </div>
            </div>
          )}

          <div className="trial-progress">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </main>

        <aside className="side-panel">
          <div className="panel">
            <p className="panel-label">事件回顾</p>
            <ul className="event-log">
              {log
                .slice(Math.max(0, log.length - 6))
                .reverse()
                .map((item) => (
                  <li key={item.id} className={EVENT_TONE[item.kind] ?? ""}>
                    <span className="log-time">
                      {DAY_NAMES[item.dayIndex]} {SLOT_LABELS[item.slotIndex] ?? ""}
                    </span>
                    <span className="log-text">{item.title}</span>
                  </li>
                ))}
            </ul>
          </div>
          <div className="panel panel-tip">
            <p className="panel-label">提示</p>
            <p className="muted small">
              试课是自动时间线，你不能操控小人。每节课上课前都可以选择「请假」，
              遇到需要确认的事件，处理完才会继续。
            </p>
          </div>
        </aside>
      </div>

      <Modal
        open={modalOpen}
        title={step.kind === "clone" ? "分身术失效" : step.title}
        tone={step.kind === "clone" || step.kind === "hospital" || step.kind === "late" ? "danger" : "notice"}
        footer={
          step.kind === "late" ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => advance("leave")}>
                请假本节课
              </button>
              <button type="button" className="btn btn-primary" onClick={() => advance("attend")}>
                继续上课
              </button>
            </>
          ) : (
            <>
              {canQuit ? (
                <button type="button" className="btn btn-ghost" onClick={handleGiveUp}>
                  不上了（直接结算）
                </button>
              ) : null}
              <button type="button" className="btn btn-primary" onClick={() => setAcked(true)}>
                继续试课
              </button>
            </>
          )
        }
      >
        <p className="event-text">{step.text}</p>
        {step.detail && step.detail.length > 0 ? (
          <p className="muted small">同时冲突的课程：{step.detail.join("、")}</p>
        ) : null}
        <div className="event-delta">
          {step.delta.money ? <span className="danger-text">校园卡 ¥{step.delta.money}</span> : null}
          {step.delta.energy ? <span className="danger-text">体力 {step.delta.energy}</span> : null}
          {step.delta.reputation ? <span className="danger-text">信誉 {step.delta.reputation}</span> : null}
          {step.delta.credits ? <span className="danger-text">学分 {step.delta.credits}</span> : null}
        </div>
        <div className="modal-stats">
          <span>当前体力 {stats.energy}</span>
          <span>学分 {stats.credits}</span>
          <span>信誉 {stats.reputation}</span>
          <span>校园卡 ¥{stats.money}</span>
        </div>
        {canQuit ? (
          <p className="muted small give-up-hint">
            你可以硬撑继续试课，也可以选择这周不上了，立刻进入周末结算。
          </p>
        ) : null}
      </Modal>

      <Modal
        open={paused}
        title="试课已暂停"
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setPaused(false)}>
            继续
          </button>
        }
      >
        <p>本周进度：{Math.round(progress)}%</p>
        <p className="muted small">暂停时不会继续扣体力，也不会触发新事件。</p>
      </Modal>
    </div>
  );
}
