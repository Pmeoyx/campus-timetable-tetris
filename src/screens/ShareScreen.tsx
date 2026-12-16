import { useMemo, useState } from "react";
import { ScheduleGrid } from "../components/ScheduleGrid";
import { buildShareUrl } from "../game/share";
import type { WeeklySchedule } from "../types";

interface ShareScreenProps {
  schedule: WeeklySchedule;
  onFriend: () => void;
  onBack: () => void;
  onPublish: () => Promise<void>;
  onUpdateMeta: (
    fields: Partial<Pick<WeeklySchedule, "title" | "creatorName" | "creatorNote">>
  ) => void;
  published: boolean;
}

export function ShareScreen({
  schedule,
  onFriend,
  onBack,
  onPublish,
  onUpdateMeta,
  published,
}: ShareScreenProps) {
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [title, setTitle] = useState(schedule.title);
  const [creatorName, setCreatorName] = useState(schedule.creatorName);
  const [creatorNote, setCreatorNote] = useState(schedule.creatorNote);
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

  const handlePublishClick = async () => {
    if (publishing || published) return;
    setPublishError(null);
    setPublishing(true);
    try {
      await onPublish();
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : "发布失败，请稍后重试");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="screen share-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="pill-btn" onClick={onBack} aria-label="返回上一页">
            ← 返回
          </button>
          <div>
            <p className="topbar-title">课表礼物卡</p>
            <p className="topbar-sub">课表已定稿，可以编辑给朋友的话和名称</p>
          </div>
        </div>
      </header>

      <div className="gift-wrap">
        <div className="gift-card">
          <div className="gift-head">
            <span className="gift-tag">礼物卡</span>
            <h2>{title.trim() || "我的一周课表"}</h2>
            <p className="muted">来自 {creatorName.trim() || "匿名同学"}</p>
          </div>

          <ScheduleGrid week={schedule.week} placements={all} hideLabels />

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

          {creatorNote.trim() ? <p className="gift-note">“{creatorNote.trim()}”</p> : null}

          <p className="gift-hint">第一眼评价后再试课 · 本周初始体力保持隐藏</p>
        </div>

        <div className="gift-edit panel">
          <p className="panel-label">编辑礼物卡</p>
          <label className="field">
            <span>课表名称</span>
            <input
              value={title}
              maxLength={16}
              onChange={(e) => {
                setTitle(e.target.value);
                onUpdateMeta({ title: e.target.value });
              }}
            />
          </label>
          <label className="field">
            <span>设计者昵称</span>
            <input
              value={creatorName}
              maxLength={12}
              onChange={(e) => {
                setCreatorName(e.target.value);
                onUpdateMeta({ creatorName: e.target.value });
              }}
            />
          </label>
          <label className="field">
            <span>给朋友的话</span>
            <textarea
              value={creatorNote}
              maxLength={60}
              rows={2}
              onChange={(e) => {
                setCreatorNote(e.target.value);
                onUpdateMeta({ creatorNote: e.target.value });
              }}
            />
          </label>
        </div>

        <div className="gift-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onFriend}>
            以好友身份试读
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleCopy}>
            {copied ? "链接已复制" : "复制分享链接"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handlePublishClick}
            disabled={published || publishing}
          >
            {published ? "已公开到课表广场" : publishing ? "正在发布…" : "公开到课表广场"}
          </button>
        </div>

        {publishError ? <p className="danger-text small">{publishError}</p> : null}

        <p className="muted small gift-tip">
          公开到课表广场后，所有玩家都能看到你的课表、留言，并点赞和评论；分享链接里的评价仍保存在当前浏览器。
        </p>
      </div>
    </div>
  );
}
