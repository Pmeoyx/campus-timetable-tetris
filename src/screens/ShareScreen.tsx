import { useMemo, useState } from "react";
import { MiniSchedule } from "../components/ScheduleGrid";
import { buildShareUrl } from "../game/share";
import type { WeeklySchedule } from "../types";

interface ShareScreenProps {
  schedule: WeeklySchedule;
  onFriend: () => void;
  onBack: () => void;
  onPublish: () => void;
  published: boolean;
}

export function ShareScreen({ schedule, onFriend, onBack, onPublish, published }: ShareScreenProps) {
  const [copied, setCopied] = useState(false);
  const all = useMemo(() => [...schedule.placements, ...schedule.freePlacements], [schedule]);

  const conflictGroups = useMemo(
    () => new Set(all.filter((p) => p.conflictGroupId).map((p) => p.conflictGroupId)).size,
    [all]
  );
  const density = Math.round((all.reduce((sum, p) => sum + (p.isFree ? 1 : 4), 0) / 98) * 100);
  const holidayCourses = all.filter((p) => p.holidayLabel).length;
  const riskLabel =
    schedule.reputationAtLock < 60 ? "停课风险" : schedule.reputationAtLock < 75 ? "风险预警" : "风险可控";

  const handleCopy = async () => {
    const url = buildShareUrl(schedule);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("复制这个链接发给好友：", url);
    }
  };

  return (
    <div className="screen share-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="icon-btn" onClick={onBack} aria-label="返回">
            ←
          </button>
          <div>
            <p className="topbar-title">课表礼物卡</p>
            <p className="topbar-sub">先让好友给第一眼评价，再让他试课</p>
          </div>
        </div>
      </header>

      <div className="gift-wrap">
        <div className="gift-card">
          <div className="gift-head">
            <span className="gift-tag">礼物卡</span>
            <h2>{schedule.title}</h2>
            <p className="muted">来自 {schedule.creatorName}</p>
          </div>

          <MiniSchedule placements={all} />

          <div className="gift-meta">
            <div>
              <span>日历类型</span>
              <strong>{schedule.week.weekEvent}</strong>
            </div>
            <div>
              <span>课程密度</span>
              <strong>{density}%</strong>
            </div>
            <div>
              <span>冲突数量</span>
              <strong className={conflictGroups > 0 ? "danger-text" : ""}>{conflictGroups}</strong>
            </div>
            <div>
              <span>信誉风险</span>
              <strong className={schedule.reputationAtLock < 60 ? "danger-text" : schedule.reputationAtLock < 75 ? "warn-text" : ""}>
                {riskLabel}
              </strong>
            </div>
            <div>
              <span>节假日课程</span>
              <strong>{holidayCourses}</strong>
            </div>
          </div>

          {schedule.creatorNote ? <p className="gift-note">“{schedule.creatorNote}”</p> : null}

          <p className="gift-hint">第一眼评价后再试课 · 本周初始体力保持隐藏</p>
        </div>

        <div className="gift-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onFriend}>
            以好友身份试读
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleCopy}>
            {copied ? "链接已复制" : "复制分享链接"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onPublish} disabled={published}>
            {published ? "已公开到课表广场" : "公开到课表广场"}
          </button>
        </div>

        <p className="muted small gift-tip">
          分享链接会把课表压缩进 URL，好友不登录也能打开和试玩；评分与评论保存在当前浏览器。
        </p>
      </div>
    </div>
  );
}
