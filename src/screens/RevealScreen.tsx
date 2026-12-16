import { useEffect, useState } from "react";
import { CampusMap } from "../components/CampusMap";
import { energyCopy } from "../game/trial";
import type { WeeklySchedule } from "../types";

interface RevealScreenProps {
  schedule: WeeklySchedule;
  onContinue: () => void;
  onBack: () => void;
}

export function RevealScreen({ schedule, onContinue, onBack }: RevealScreenProps) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStage(1), 900),
      window.setTimeout(() => setStage(2), 2200),
      window.setTimeout(() => setStage(3), 3000),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <div className="screen reveal-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="pill-btn" onClick={onBack} aria-label="返回排课">
            ← 返回
          </button>
          <div>
            <p className="topbar-title">课表已锁定</p>
            <p className="topbar-sub">返回会重新排这一周</p>
          </div>
        </div>
      </header>

      <div className="reveal-stage">
        <p className={`reveal-line ${stage >= 0 ? "reveal-line-on" : ""}`}>课表已锁定</p>
        <p className={`reveal-line reveal-line-2 ${stage >= 1 ? "reveal-line-on" : ""}`}>
          正在检测你的大学生存能力…
        </p>

        <div className={`energy-card ${stage >= 2 ? "energy-card-flipped" : ""}`}>
          <div className="energy-card-inner">
            <div className="energy-card-front">
              <span>元气卡</span>
              <small>本周初始体力</small>
              <strong>?</strong>
            </div>
            <div className="energy-card-back">
              <small>本周初始体力</small>
              <strong>{schedule.hiddenEnergy}</strong>
              <span>{schedule.energyTier}</span>
            </div>
          </div>
        </div>

        <p className={`reveal-copy ${stage >= 3 ? "reveal-copy-on" : ""}`}>
          {stage >= 3 ? energyCopy(schedule.hiddenEnergy) : " "}
        </p>

        <div className={`reveal-stats ${stage >= 3 ? "reveal-stats-on" : ""}`}>
          <div>
            <span>信誉分</span>
            <strong>{schedule.reputationAtLock}</strong>
          </div>
          <div>
            <span>学分</span>
            <strong>{schedule.creditsAtLock}</strong>
          </div>
          <div>
            <span>本周学分要求</span>
            <strong>{schedule.week.requiredCredits}</strong>
          </div>
          <div>
            <span>校园卡余额</span>
            <strong>¥200</strong>
          </div>
        </div>

        <div className={`reveal-map ${stage >= 3 ? "reveal-map-on" : ""}`}>
          <CampusMap location="dorm" compact />
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg reveal-next"
          onClick={onContinue}
          disabled={stage < 3}
        >
          开始试课
        </button>
        <p className="muted small">试课是自动时间线，你只需要围观和处理事件。</p>
      </div>
    </div>
  );
}
