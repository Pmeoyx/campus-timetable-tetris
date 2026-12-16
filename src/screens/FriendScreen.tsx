import { useMemo, useState } from "react";
import { ScheduleGrid } from "../components/ScheduleGrid";
import { Stars } from "../components/Stars";
import { TrialScreen } from "./TrialScreen";
import { getSessionId, computeMetrics } from "../game/share";
import { makeId } from "../game/rng";
import type { Review, TrialResult, WeeklySchedule } from "../types";

const TAGS = [
  "早八太多",
  "周末上课",
  "满课",
  "体力透支",
  "没有饭点",
  "课程冲突",
  "可能会进医院",
  "我觉得我能活",
];

interface FriendScreenProps {
  schedule: WeeklySchedule;
  existingReview?: Review | null;
  onSaveReview: (review: Review) => void;
  onExit: () => void;
}

type Stage = "first" | "trial" | "after" | "done";

function FriendTopbar({ onExit }: { onExit: () => void }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="pill-btn" onClick={onExit} aria-label="返回上一页">
          ← 返回
        </button>
        <div>
          <p className="topbar-title">试读好友课表</p>
          <p className="topbar-sub">返回后未提交的评价不会保存</p>
        </div>
      </div>
    </header>
  );
}

export function FriendScreen({ schedule, existingReview, onSaveReview, onExit }: FriendScreenProps) {
  const [stage, setStage] = useState<Stage>(existingReview ? "done" : "first");
  const [name, setName] = useState("路过的同学");
  const [firstRating, setFirstRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [firstComment, setFirstComment] = useState("");
  const [afterRating, setAfterRating] = useState(0);
  const [afterComment, setAfterComment] = useState("");
  const [recommend, setRecommend] = useState<boolean | null>(null);
  const [promote, setPromote] = useState<boolean | null>(null);
  const [trialResult, setTrialResult] = useState<TrialResult | null>(null);
  const [saved, setSaved] = useState<Review | null>(existingReview ?? null);

  const all = useMemo(
    () => [...schedule.placements, ...schedule.freePlacements],
    [schedule]
  );

  const conflictGroups = useMemo(
    () => new Set(all.filter((p) => p.conflictGroupId).map((p) => p.conflictGroupId)).size,
    [all]
  );
  const holidayCourses = all.filter((p) => p.holidayLabel).length;

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const submitReview = () => {
    if (!trialResult || afterRating === 0 || recommend === null || promote === null) return;
    const review: Review = {
      id: makeId("rev"),
      scheduleId: schedule.id,
      sessionId: getSessionId(),
      reviewerName: name.trim().slice(0, 12) || "路过的同学",
      firstRating,
      firstTags: tags,
      firstComment: firstComment.slice(0, 40),
      afterRating,
      afterComment: afterComment.slice(0, 80),
      recommend,
      suggestPromote: promote,
      trial: trialResult,
      createdAt: new Date().toISOString(),
    };
    setSaved(review);
    onSaveReview(review);
    setStage("done");
  };

  if (stage === "trial") {
    return (
      <TrialScreen
        schedule={schedule}
        heading="好友试课中（同一隐藏体力 / 同一随机种子）"
        onBack={() => setStage("first")}
        onFinish={(result) => {
          setTrialResult(result);
          setStage("after");
        }}
      />
    );
  }

  if (stage === "done") {
    const metrics = saved
      ? computeMetrics([saved])
      : null;
    return (
      <div className="screen friend-screen">
        <FriendTopbar onExit={onExit} />
        <div className="friend-panel friend-done">
          <h2>试读完成</h2>
          <p className="muted">你的评价已经保存到当前浏览器，可以出现在课表广场的指数里。</p>
          {saved ? (
            <div className="reviewed-card">
              <div>
                <span className="muted small">第一眼</span>
                <Stars value={saved.firstRating} readOnly size="sm" />
              </div>
              <div>
                <span className="muted small">试课后</span>
                <Stars value={saved.afterRating} readOnly size="sm" />
              </div>
              {metrics ? (
                <div className="metric-row">
                  <span>想上指数 {metrics.wantScore.toFixed(1)}</span>
                  <span>可活指数 {metrics.aliveScore.toFixed(1)}</span>
                  <span>推广指数 {metrics.promoteScore}%</span>
                </div>
              ) : null}
              {saved.afterComment ? <p className="comment">“{saved.afterComment}”</p> : null}
            </div>
          ) : null}
          <button type="button" className="btn btn-primary" onClick={onExit}>
            返回
          </button>
        </div>
      </div>
    );
  }

  if (stage === "after" && trialResult) {
    return (
      <div className="screen friend-screen">
        <FriendTopbar onExit={onExit} />
        <div className="friend-panel">
          <p className="panel-label">试课结束 · 第二次评价</p>
          <h2>你还愿意上这份课表吗？</h2>

          <div className="compare-row">
            <div>
              <span className="muted small">第一眼评分</span>
              <Stars value={firstRating} readOnly />
            </div>
            <div>
              <span className="muted small">试课后评分</span>
              <Stars value={afterRating} onChange={setAfterRating} />
            </div>
          </div>

          <div className="result-numbers">
            <div>
              <span>最终学分</span>
              <strong>{trialResult.credits}</strong>
            </div>
            <div>
              <span>最终信誉</span>
              <strong className={trialResult.reputation < 60 ? "danger-text" : ""}>
                {trialResult.reputation}
              </strong>
            </div>
            <div>
              <span>进医院</span>
              <strong className={trialResult.hospitalCount > 0 ? "danger-text" : ""}>
                {trialResult.hospitalCount}
              </strong>
            </div>
            <div>
              <span>是否停课</span>
              <strong>{trialResult.suspended ? "是" : "否"}</strong>
            </div>
          </div>

          <div className="toggle-row">
            <span>是否推荐给其他同学</span>
            <div>
              <button
                type="button"
                className={`toggle-btn ${recommend === true ? "toggle-on" : ""}`}
                onClick={() => setRecommend(true)}
              >
                推荐
              </button>
              <button
                type="button"
                className={`toggle-btn ${recommend === false ? "toggle-on" : ""}`}
                onClick={() => setRecommend(false)}
              >
                不推荐
              </button>
            </div>
          </div>

          <div className="toggle-row">
            <span>是否建议课表公开推广</span>
            <div>
              <button
                type="button"
                className={`toggle-btn ${promote === true ? "toggle-on" : ""}`}
                onClick={() => setPromote(true)}
              >
                建议推广
              </button>
              <button
                type="button"
                className={`toggle-btn ${promote === false ? "toggle-on" : ""}`}
                onClick={() => setPromote(false)}
              >
                不建议
              </button>
            </div>
          </div>

          <label className="field">
            <span>二次评论（最多 80 字）</span>
            <textarea
              value={afterComment}
              maxLength={80}
              rows={3}
              onChange={(e) => setAfterComment(e.target.value)}
              placeholder="试完之后想说什么？"
            />
          </label>

          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={afterRating === 0 || recommend === null || promote === null}
            onClick={submitReview}
          >
            提交第二次评价
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen friend-screen">
      <FriendTopbar onExit={onExit} />
      <div className="friend-panel">
        <p className="panel-label">好友第一眼评价</p>
        <h2>{schedule.title}</h2>
        <p className="muted">来自 {schedule.creatorName} 的课表</p>

        <ScheduleGrid week={schedule.week} placements={all} hideLabels />

        <div className="gift-meta">
          <div>
            <span>课程密度</span>
            <strong>{Math.round((all.reduce((sum, p) => sum + (p.isFree ? 1 : 4), 0) / 98) * 100)}%</strong>
          </div>
          <div>
            <span>冲突数量</span>
            <strong className={conflictGroups > 0 ? "danger-text" : ""}>{conflictGroups}</strong>
          </div>
          <div>
            <span>节假日课程</span>
            <strong>{holidayCourses}</strong>
          </div>
          <div>
            <span>初始体力</span>
            <strong className="muted">隐藏</strong>
          </div>
        </div>

        {schedule.creatorNote ? <p className="gift-note">“{schedule.creatorNote}”</p> : null}

        <div className="form-block">
          <p className="panel-label">想不想上？</p>
          <Stars value={firstRating} onChange={setFirstRating} size="lg" />
        </div>

        <div className="form-block">
          <p className="panel-label">最担心的问题（可多选）</p>
          <div className="tag-row">
            {TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`tag-chip ${tags.includes(tag) ? "tag-chip-on" : ""}`}
                onClick={() => toggleTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="form-block">
          <label className="field">
            <span>昵称（最多 12 字）</span>
            <input value={name} maxLength={12} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>第一眼评论（最多 40 字，可选）</span>
            <textarea
              value={firstComment}
              maxLength={40}
              rows={2}
              onChange={(e) => setFirstComment(e.target.value)}
              placeholder="看一眼就想说的话"
            />
          </label>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block btn-lg"
          disabled={firstRating === 0}
          onClick={() => setStage("trial")}
        >
          {firstRating === 0 ? "先给第一眼评价才能试读" : "开始试读"}
        </button>

        <button type="button" className="home-help" onClick={onExit}>
          先不试了
        </button>
      </div>
    </div>
  );
}
