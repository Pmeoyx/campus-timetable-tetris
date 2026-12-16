import { useState } from "react";
import { ScheduleGrid } from "../components/ScheduleGrid";
import type { TrialResult, WeeklySchedule } from "../types";

interface ResultScreenProps {
  schedule: WeeklySchedule;
  result: TrialResult;
  onShare: () => void;
  onRestart: () => void;
  onPlaza: () => void;
  onBack: () => void;
}

const REST_TASKS = [
  "连续两晚按时睡觉",
  "食堂好好吃饭",
  "校园散步",
  "整理本周课表",
  "向辅导员提交复盘",
];

export function ResultScreen({
  schedule,
  result,
  onShare,
  onRestart,
  onPlaza,
  onBack,
}: ResultScreenProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [resolved, setResolved] = useState(false);

  const toggleTask = (task: string) => {
    if (resolved) return;
    setPicked((prev) =>
      prev.includes(task) ? prev.filter((t) => t !== task) : prev.length >= 3 ? prev : [...prev, task]
    );
  };

  const restoredReputation = Math.max(60, result.reputation + picked.length * 2);

  return (
    <div className="screen result-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="pill-btn" onClick={onBack} aria-label="返回首页">
            ← 返回
          </button>
          <div>
            <p className="topbar-title">周末结算</p>
            <p className="topbar-sub">这一周的试课结果</p>
          </div>
        </div>
      </header>

      <header className="result-hero">
        <p className="result-kicker">周末结算</p>
        <h2>{result.resultTitle}</h2>
        <p className="muted">{schedule.title} · {schedule.creatorName} 设计</p>
      </header>

      {result.creditTarget > 0 ? (
        result.warning ? (
          <section className="notice-card">
            <p className="notice-title">教务处警告 · {result.warning.title}</p>
            <p>{result.warning.text}</p>
            <p className="muted small">
              本周学分 {result.credits} / 要求 {result.creditTarget}，缺口 {result.creditShortfall} 学分。
              {result.warning.type === "forcedSchedule" && result.forcedCredits > 0
                ? ` 下一周开局将自带 ${result.forcedCredits} 学分的固定预排课程。`
                : ""}
            </p>
          </section>
        ) : (
          <section className="notice-card notice-ok">
            <p className="notice-title">学分达标</p>
            <p>
              本周学分 {result.credits} / 要求 {result.creditTarget}，没有触发教务处警告。
            </p>
          </section>
        )
      ) : null}

      {result.suspended ? (
        <section className="notice-card">
          <p className="notice-title">教务系统通知</p>
          <p>
            当前信誉分：{result.reputation}
            <br />
            下周禁止正常排课。
            <br />
            进入停课整顿周。
          </p>
          {!resolved ? (
            <>
              <p className="muted small">从下面 5 个恢复任务中选择 3 个：</p>
              <div className="task-list">
                {REST_TASKS.map((task) => (
                  <button
                    key={task}
                    type="button"
                    className={`task-chip ${picked.includes(task) ? "task-chip-on" : ""}`}
                    onClick={() => toggleTask(task)}
                  >
                    {task}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={picked.length !== 3}
                onClick={() => setResolved(true)}
              >
                提交停课周复盘
              </button>
            </>
          ) : (
            <p className="good-text">
              停课周结束，信誉恢复到 {restoredReputation}，下一周可以重新排课（学分不自动恢复）。
            </p>
          )}
        </section>
      ) : null}

      <div className="result-grid">
        <section className="panel">
          <p className="panel-label">最终数值</p>
          <div className="result-numbers">
            <div>
              <span>学分 / 要求</span>
              <strong className={result.credits < result.creditTarget ? "danger-text" : ""}>
                {result.creditTarget > 0 ? `${result.credits}/${result.creditTarget}` : result.credits}
              </strong>
            </div>
            <div>
              <span>体力</span>
              <strong className={result.energy < 20 ? "danger-text" : ""}>{result.energy}</strong>
            </div>
            <div>
              <span>信誉</span>
              <strong className={result.reputation < 60 ? "danger-text" : ""}>{result.reputation}</strong>
            </div>
            <div>
              <span>校园卡</span>
              <strong className={result.money < 0 ? "danger-text" : ""}>¥{result.money}</strong>
            </div>
          </div>
          <div className="mini-stats">
            <div>
              <span>迟到</span>
              <strong>{result.lateCount}</strong>
            </div>
            <div>
              <span>睡着</span>
              <strong>{result.sleepCount}</strong>
            </div>
            <div>
              <span>冲突</span>
              <strong>{result.conflictCount}</strong>
            </div>
            <div>
              <span>进医院</span>
              <strong>{result.hospitalCount}</strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <p className="panel-label">获得徽章</p>
          <div className="badge-list">
            {result.badges.map((badge) => (
              <span key={badge} className="badge">
                {badge}
              </span>
            ))}
          </div>
          <p className="panel-label panel-label-gap">本周课表</p>
          <ScheduleGrid
            week={schedule.week}
            placements={[...schedule.placements, ...schedule.freePlacements]}
            hideLabels
          />
        </section>
      </div>

      <div className="result-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onShare}>
          生成课表礼物卡
        </button>
        <button type="button" className="btn btn-ghost" onClick={onPlaza}>
          去课表广场
        </button>
        <button type="button" className="btn btn-ghost" onClick={onRestart}>
          重新开始
        </button>
      </div>
    </div>
  );
}
